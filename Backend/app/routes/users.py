from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session

from app.database import get_db
import app.models as models
import schemas

router = APIRouter(prefix="/api/users", tags=["Users"])

@router.get("/{username}", response_model=schemas.UserProfileResponse)
def get_user_profile(username: str, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.username == username).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    reviews = (
        db.query(models.Review)
        .filter(models.Review.user_id == user.id)
        .order_by(models.Review.created_at.desc())
        .all()
    )

    # Calculate Karma: total likes on this user's reviews + total likes on their comments
    review_karma = (
        db.query(models.ReviewLike)
        .join(models.Review, models.ReviewLike.review_id == models.Review.id)
        .filter(models.Review.user_id == user.id)
        .count()
    )

    comment_karma = (
        db.query(models.CommentLike)
        .join(models.Comment, models.CommentLike.comment_id == models.Comment.id)
        .filter(models.Comment.user_id == user.id)
        .count()
    )

    return {
        "id": user.id,
        "username": user.username,
        "created_at": user.created_at,
        "total_reviews": len(reviews),
        "karma": review_karma + comment_karma,
        "reviews": reviews,
    }
