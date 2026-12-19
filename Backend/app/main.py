from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routes import auth, games, reviews, users 

app = FastAPI(title="Hash API", description="Backend for Hash, a game review platform.", version="1.0.0")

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

app.include_router(auth.router)
app.include_router(games.router)
app.include_router(reviews.router)
app.include_router(users.router) 