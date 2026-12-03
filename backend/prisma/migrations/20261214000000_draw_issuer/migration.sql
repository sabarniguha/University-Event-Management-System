-- Remember which user issued each lucky draw, so winner details can be limited to that person and admins. Existing rows stay NULL.
ALTER TABLE "EventDraw" ADD COLUMN "drawnById" INTEGER;
