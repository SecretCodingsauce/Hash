from fastapi import APIRouter, HTTPException, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from auth_utils import get_current_user, get_optional_user
import app.models as models
import schemas

router = APIRouter(prefix="/api", tags=["Reviews & Comments"])


@router.post("/reviews", response_model=schemas.ReviewResponse, status_code=status.HTTP_201_CREATED)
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


@router.get("/games/{game_id}/reviews", response_model=list[schemas.ReviewResponse])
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



@router.get("/reviews/{review_id}", response_model=schemas.ReviewResponse)
def get_single_review(
    review_id: int,
    current_user: models.User | None = Depends(get_optional_user),
    db: Session = Depends(get_db)):
    review = db.query(models.Review).filter(models.Review.id == review_id).first()
   
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    
    review.total_likes = len(review.likes)
    review.user_has_liked = (
        any(like.user_id == current_user.id for like in review.likes)
        if current_user else False
    )
    return review

@router.get("/reviews/{review_id}/comments", response_model=list[schemas.CommentResponse])
def get_review_comments(review_id: int,
                        current_user: models.User | None = Depends(get_optional_user),
                        db: Session = Depends(get_db)):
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
    for c in comments:
        c.total_likes = len(c.likes)
        c.user_has_liked = (
            any(like.user_id == current_user.id for like in c.likes)
            if current_user else False
        )

    return comments

@router.post("/reviews/{review_id}/comments", response_model=schemas.CommentResponse, status_code=status.HTTP_201_CREATED)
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



@router.put("/reviews/{review_id}", response_model=schemas.ReviewResponse)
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


@router.delete("/reviews/{review_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_review(
    review_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    review = db.query(models.Review).filter(models.Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")

    if review.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Cannot delete this review.")

    db.delete(review)
    db.commit()
    return None

@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(
    comment_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    comment = db.query(models.Comment).filter(models.Comment.id == comment_id).first()
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")

    if comment.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Cannot delete this comment.")

    db.delete(comment)
    db.commit()
    return None

@router.post("/reviews/{review_id}/like")
def toggle_review_like(
    review_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    review = db.query(models.Review).filter(models.Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")

    existing_like = db.query(models.ReviewLike).filter(
        models.ReviewLike.user_id == current_user.id,
        models.ReviewLike.review_id == review_id
    ).first()

    if existing_like:
        db.delete(existing_like)
        db.commit()
        liked = False
    else:
        db.add(models.ReviewLike(user_id=current_user.id, review_id=review_id))
        db.commit()
        liked = True

    total_likes = db.query(models.ReviewLike).filter(models.ReviewLike.review_id == review_id).count()
    return {"liked": liked, "total_likes": total_likes}

@router.post("/comments/{comment_id}/like")
def toggle_comment_like(
    comment_id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    comment = db.query(models.Comment).filter(models.Comment.id == comment_id).first()
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")

    existing_like = db.query(models.CommentLike).filter(
        models.CommentLike.user_id == current_user.id,
        models.CommentLike.comment_id == comment_id
    ).first()

    if existing_like:
        db.delete(existing_like)
        db.commit()
        liked = False
    else:
        db.add(models.CommentLike(user_id=current_user.id, comment_id=comment_id))
        db.commit()
        liked = True

    total_likes = db.query(models.CommentLike).filter(models.CommentLike.comment_id == comment_id).count()
    return {"liked": liked, "total_likes": total_likes}