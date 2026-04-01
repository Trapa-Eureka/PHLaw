import asyncio, re, sys
sys.path.insert(0, '.')
from dotenv import load_dotenv; load_dotenv()
from utils.http import fetch

async def find():
    for year in [2024, 2025]:
        for prefix, slug in [('RR', 'Revenue-Regulations'), ('RMC', 'Revenue-Memorandum-Circulars')]:
            url = f'https://www.bir.gov.ph/{year}-{slug}'
            try:
                html = await fetch(url)
                codes = re.findall(r'"code"\s*:\s*"(\d+)"', html or '')
                print(f'{prefix} {year}: {codes if codes else "NOT FOUND"}')
            except Exception as e:
                print(f'{prefix} {year}: ERROR - {e}')

asyncio.run(find())
