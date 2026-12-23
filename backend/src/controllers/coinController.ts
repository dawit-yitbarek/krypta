import { Request, Response } from 'express';
import logger from '../config/logger.js';
import { COINGECKO_DEMO_API_KEY } from '../config/env.js';

export const getTopMarketCapCoins = async (req: Request, res: Response) => {
    const rawLimit = Number(req.query.limit ?? 100);
    const limit = Number.isFinite(rawLimit)
        ? Math.min(Math.max(Math.trunc(rawLimit), 1), 250)
        : 100;

    try {
        const STABLECOINS = new Set([
            "USDT", "USDC", "USDS", "DAI", "FDUSD", "TUSD", "USDE", "PYUSD",
        ]);

        const url = new URL("https://api.coingecko.com/api/v3/coins/markets");
        url.searchParams.set("vs_currency", "usd");
        url.searchParams.set("order", "market_cap_desc");
        url.searchParams.set("per_page", String(limit));
        url.searchParams.set("page", "1");

        const headers: HeadersInit = { accept: "application/json" };
        if (COINGECKO_DEMO_API_KEY) {
            headers["x-cg-demo-api-key"] = COINGECKO_DEMO_API_KEY;
        }

        const response = await fetch(url, { headers });
        const data = await response.json();

        if (!response.ok || !Array.isArray(data)) {
            const upstreamMsg =
                data?.status?.error_message ||
                data?.error ||
                `HTTP ${response.status}`;
            logger.error(`CoinGecko markets error: ${upstreamMsg}`);
            return res.status(response.status === 429 ? 429 : 502).json({
                error: "Upstream market data unavailable",
                details: upstreamMsg,
            });
        }

        const tradableCoins = data
            .filter((coin: any) => coin?.symbol && !STABLECOINS.has(coin.symbol.toUpperCase()))
            .slice(0, limit)
            .map((coin: any) => {
                const baseAsset = coin.symbol.toUpperCase();
                return {
                    id: coin.id,
                    name: coin.name,
                    baseAsset,
                    symbol: `${baseAsset}/USDT`,
                    marketCapRank: coin.market_cap_rank,
                    marketCap: coin.market_cap,
                    logo: coin.image,
                    price: coin.current_price,
                    changePct: coin.price_change_percentage_24h,
                    high24h: coin.high_24h,
                    low24h: coin.low_24h,
                    quoteVolume24h: 0,
                    baseVolume24h: 0,
                    direction: "neutral",
                };
            });

        return res.json(tradableCoins);
    } catch (error: any) {
        logger.error(`Failed to fetch coins list: ${error?.message || error}`);
        return res.status(500).json({ error: "Failed to fetch coins list" });
    }
};