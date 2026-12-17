from fastapi import APIRouter, HTTPException, Query
import httpx
from services.igdb_service import search_games, get_game_details

router = APIRouter(prefix="/api/games", tags=["Games"])

@router.get("/search")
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

@router.get("/{game_id}")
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
