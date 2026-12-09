// [BE] src/routes/wilayah.routes.ts
import { Router, Request, Response, NextFunction } from "express";

export const wilayahRoutes = Router();

const fetchWilayahJson = async (path: string) => {
  const response = await fetch(`https://wilayah.id/api/${path}`);
  if (!response.ok) throw new Error(`Wilayah API error: ${response.status}`);
  return response.json();
};

wilayahRoutes.get("/provinces", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await fetchWilayahJson("provinces.json");
    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

wilayahRoutes.get("/regencies/:provinceCode", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const code = encodeURIComponent(String(req.params.provinceCode));
    const data = await fetchWilayahJson(`regencies/${code}.json`);
    return res.json(data);
  } catch (err) {
    return next(err);
  }
});