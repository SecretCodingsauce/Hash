from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, ConfigDict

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
    rating: float = Field(..., ge=0.5, le=5.0)  # Enforces 0.5 to 5.0 stars
    review_text: str | None = None
  
    
class ReviewResponse(ReviewCreate):
    id: int
    created_at: datetime
    author: UserResponse

    model_config = ConfigDict(from_attributes=True)