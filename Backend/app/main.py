from random import sample


from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm

import httpx
from fastapi import FastAPI, HTTPException, Query, status, Depends
from sqlalchemy.orm import Session

from services.igdb_service import get_twitch_access_token, search_games, get_game_details
from app.database import get_db
import app.models as models
import schemas 
from auth_utils import hash_password, verify_password, create_access_token, get_current_user



app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/api/auth/signup", response_model=schemas.TokenResponse, status_code=status.HTTP_201_CREATED)
def signup(user_data: schemas.UserCreate, db: Session = Depends(get_db)):
    # 1. Check if username or email is already taken
    existing_user = db.query(models.User).filter(
        (models.User.username == user_data.username) | (models.User.email == user_data.email)
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username or email already registered"
        )

    # 2. Hash the plain-text password and create the new user
    new_user = models.User(
        username=user_data.username,
        email=user_data.email,
        hashed_password=hash_password(user_data.password)
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # 3. Log them in immediately by returning a JWT token alongside their user info
    token = create_access_token(new_user.id)

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": new_user
    }

@app.post("/api/auth/login", response_model=schemas.TokenResponse)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    # 1. Look up user by username (or email)
    user = db.query(models.User).filter(
        (models.User.username == form_data.username) | (models.User.email == form_data.username)
    ).first()

    # 2. Verify user exists AND password hash matches
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password"
        )

    # 3. Issue a fresh 7-day JWT token
    token = create_access_token(user.id)

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user
    }


@app.get("/")
async def read_root():
    return {"Hello": "World"}


@app.get("/api/test-token")
async def test_token():
    try:
        token = await get_twitch_access_token()
        return {
            "status": "Success!",
            "token_preview": f"{token[:6]}..."
        }
    except httpx.HTTPStatusError as e:
        raise HTTPException(
            status_code=e.response.status_code, 
            detail=f"Twitch Auth Failed: {e.response.text}"
        )

@app.get("/api/games/search")
async def api_search_games(
    q: str = Query(..., min_length=1, description="Game title to search for")
):
    try:
        results = await search_games(query=q)
        return {"results": results}
    except httpx.HTTPStatusError as e:
        raise HTTPException(
            status_code=e.response.status_code,
            detail=f"IGDB API Error: {e.response.text}"
        )

@app.get("/api/games/{game_id}")
async def api_get_game_details(game_id: int):
    try:
        game = await get_game_details(game_id)
        if not game:
            raise HTTPException(status_code=404, detail="Game not found")
        return game
    except httpx.HTTPStatusError as e:
        raise HTTPException(
            status_code=e.response.status_code,
            detail=f"IGDB API Error: {e.response.text}"
        )


@app.post("/api/reviews", response_model=schemas.ReviewResponse, status_code=status.HTTP_201_CREATED)
def create_review(review: schemas.ReviewCreate, 
                  current_user: models.User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    """
    Saves a new game review to PostgreSQL.
    """
    # 1. Convert the validated Pydantic schema into a SQLAlchemy model instance
    new_review = models.Review(
        igdb_game_id=review.igdb_game_id,
        game_name=review.game_name,
        title=review.title,
        platform=review.platform,
        play_status=review.play_status,
        contains_spoilers=review.contains_spoilers,
        user_id=current_user.id,
        rating=review.rating,
        review_text=review.review_text,
    )

    # 2. Stage, commit to PostgreSQL, and refresh to get the auto-generated 'id' & 'created_at'
    db.add(new_review)
    db.commit()
    db.refresh(new_review)

    return new_review


@app.get("/api/games/{game_id}/reviews", response_model=list[schemas.ReviewResponse])
def get_game_reviews(game_id: int, db: Session = Depends(get_db)):
    """
    Fetches all reviews for a specific game, ordered newest first.
    """
    reviews = (
        db.query(models.Review)
        .filter(models.Review.igdb_game_id == game_id)
        .order_by(models.Review.created_at.desc())
        .all()
    )
    return reviews



@app.get("/api/reviews/{review_id}", response_model=schemas.ReviewResponse)
def get_single_review(review_id: int, db: Session = Depends(get_db)):
    review = db.query(models.Review).filter(models.Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    return review

@app.get("/api/reviews/{review_id}/comments", response_model=list[schemas.CommentResponse])
def get_review_comments(review_id: int, db: Session = Depends(get_db)):
    # Verify the review exists first
    review = db.query(models.Review).filter(models.Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")

    comments = (
        db.query(models.Comment)
        .filter(models.Comment.review_id == review_id)
        .order_by(models.Comment.created_at.asc())  # Oldest first for discussion flow
        .all()
    )
    return comments

@app.post("/api/reviews/{review_id}/comments", response_model=schemas.CommentResponse, status_code=status.HTTP_201_CREATED)
def create_review_comment(
    review_id: int,
    comment: schemas.CommentCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    review = db.query(models.Review).filter(models.Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")

    new_comment = models.Comment(
        content=comment.content,
        review_id=review_id,
        user_id=current_user.id
    )

    db.add(new_comment)
    db.commit()
    db.refresh(new_comment)

    return new_comment



@app.put("/api/reviews/{review_id}", response_model=schemas.ReviewResponse)
def update_review(
    review_id: int,
    updated_data: schemas.ReviewCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    review = db.query(models.Review).filter(models.Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")

    # Security check: ensure the logged-in user owns this review
    if review.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only edit your own reviews")

    review.title = updated_data.title
    review.platform = updated_data.platform
    review.play_status = updated_data.play_status
    review.contains_spoilers = updated_data.contains_spoilers
    review.rating = updated_data.rating
    review.review_text = updated_data.review_text

    db.commit()
    db.refresh(review)
    return review
