from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, ConfigDict
from typing import Literal

class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=30, pattern="^[a-zA-Z0-9_]+$")
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=100)

class UserResponse(BaseModel):
    id: int
    username: str
    email: EmailStr
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class ReviewCreate(BaseModel):
    igdb_game_id: int
    game_name: str
    title: str | None = Field(None, max_length=120)
    platform: str | None = Field(None, max_length=50)
    play_status: Literal["completed", "playing", "dropped", "replay"] = "completed"
    contains_spoilers: bool = False
    rating: float = Field(..., ge=0.5, le=5.0)  # Enforces 0.5 to 5.0 stars
    review_text: str | None = None
  
    
class ReviewResponse(ReviewCreate):
    id: int
    created_at: datetime
    author: UserResponse
    total_likes: int = 0
    user_has_liked: bool = False

    model_config = ConfigDict(from_attributes=True)


class CommentCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=1000)

class CommentResponse(BaseModel):
    id: int
    content: str
    created_at: datetime
    review_id: int
    author: UserResponse
    total_likes: int = 0
    user_has_liked: bool = False

    model_config = ConfigDict(from_attributes=True)

class UserProfileResponse(BaseModel):
    id: int
    username: str
    created_at: datetime
    total_reviews: int
    karma: int  # Total likes earned on reviews + comments!
    reviews: list[ReviewResponse]
