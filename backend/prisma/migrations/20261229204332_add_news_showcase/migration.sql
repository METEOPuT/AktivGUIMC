-- AlterTable
ALTER TABLE "News" ADD COLUMN     "featuredOrder" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "isFeatured" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "News_isFeatured_featuredOrder_idx" ON "News"("isFeatured", "featuredOrder");
