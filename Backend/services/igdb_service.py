import time
import httpx
from app.config import settings 

# Simple in-memory cache so we reuse the token until it expires
_token_cache = {
    "access_token": None,
    "expires_at": 0
}

async def get_twitch_access_token() -> str:
    """
    Fetches an App Access Token from Twitch using Client Credentials,
    or returns the cached token if it is still valid.
    """
    # 1. Check if we already have a valid token (with a 60-second safety buffer)
    if _token_cache["access_token"] and time.time() < (_token_cache["expires_at"] - 60):
        return _token_cache["access_token"]

    # 2. If not, request a new one from Twitch's OAuth endpoint
    url = "https://id.twitch.tv/oauth2/token"
    params = {
        "client_id": settings.client_id,
        "client_secret": settings.client_secret,
        "grant_type": "client_credentials"
    }

    # 3. Use httpx.AsyncClient to make a non-blocking POST request
    async with httpx.AsyncClient(follow_redirects=True) as client:
        response = await client.post(url, params=params)
        
        # Raises an HTTPStatusError if Twitch returns a 400 or 500 error (e.g., bad secret)
        response.raise_for_status() 
        
        data = response.json()

    # 4. Save the token and calculate its exact expiration timestamp
    _token_cache["access_token"] = data["access_token"]
    _token_cache["expires_at"] = time.time() + data["expires_in"]

    return _token_cache["access_token"]



async def search_games(query: str, limit: int = 12) -> list[dict]:
    """
    Searches IGDB for games matching the query string and formats cover image URLs.
    """
    # 1. Get our valid Bearer token (automatically uses cache if valid)
    token = await get_twitch_access_token()

    # 2. IGDB requires both Client-ID and Authorization headers
    url = "https://api.igdb.com/v4/games"
    headers = {
        "Client-ID": settings.client_id,
        "Authorization": f"Bearer {token}",
        "Accept": "application/json"
    }

    # 3. Apicalypse query body: ask ONLY for the fields our UI needs
    # cover.url uses "dot notation" to automatically expand the cover object!
    apicalypse_body = f'''
        search "{query}";
        fields name, cover.url, first_release_date, summary, genres.name;
        limit {limit};
    '''

    async with httpx.AsyncClient() as client:
        response = await client.post(url, headers=headers, content=apicalypse_body)
        response.raise_for_status()
        games = response.json()

    # 4. Clean up the image URLs before sending them to React
    for game in games:
        if "cover" in game and "url" in game["cover"]:
            # IGDB returns "//://igdb.com"
            # Swap "t_thumb" for "t_cover_big" and add "https:"
            raw_url = game["cover"]["url"]
            game["cover"]["url"] = "https:" + raw_url.replace("t_thumb", "t_cover_big")

    return games


async def get_game_details(game_id: int) -> dict | None:
    """
    Fetches detailed metadata for a single game by its IGDB ID.
    """
    token = await get_twitch_access_token()

    url = "https://api.igdb.com/v4/games"
    headers = {
        "Client-ID": settings.client_id,
        "Authorization": f"Bearer {token}",
        "Accept": "application/json"
    }

    # Query by exact ID using 'where id = ...;'
    # involved_companies.company.name grabs the studio/publisher names!
    apicalypse_body = f'''
        fields name, summary, storyline, first_release_date, rating,
               cover.url, genres.name, platforms.name,
               involved_companies.company.name, involved_companies.developer;
        where id = {game_id};
        limit 1;
    '''

    async with httpx.AsyncClient() as client:
        response = await client.post(url, headers=headers, content=apicalypse_body)
        response.raise_for_status()
        games = response.json()

    if not games:
        return None

    game = games[0]

    # Upgrade cover image to high-res
    if "cover" in game and "url" in game["cover"]:
        raw_url = game["cover"]["url"]
        game["cover"]["url"] = "https:" + raw_url.replace("t_thumb", "t_cover_big")

    return game