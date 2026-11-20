-- CreateTable
CREATE TABLE "LearningAcademyPriceVersion" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "scopeKey" VARCHAR(40) NOT NULL,
    "courseId" UUID,
    "revision" INTEGER NOT NULL,
    "individualCents" INTEGER NOT NULL,
    "fiveCents" INTEGER NOT NULL,
    "followUpIndividualCents" INTEGER NOT NULL,
    "followUpFiveCents" INTEGER NOT NULL,
    "vatRateBps" INTEGER NOT NULL,
    "vatTreatment" VARCHAR(20) NOT NULL,
    "taxStatus" VARCHAR(30) NOT NULL,
    "taxReference" VARCHAR(500) NOT NULL,
    "createdByUserId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LearningAcademyPriceVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LearningAcademyPromotion" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "revision" INTEGER NOT NULL DEFAULT 1,
    "kind" VARCHAR(20) NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "code" VARCHAR(40),
    "userId" UUID,
    "organizationId" UUID,
    "percentage" INTEGER NOT NULL,
    "courseIds" UUID[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "validFrom" TIMESTAMPTZ(3),
    "validUntil" TIMESTAMPTZ(3),
    "maximumUses" INTEGER,
    "maximumPerAccount" INTEGER,
    "quantity" INTEGER,
    "creationKey" UUID NOT NULL,
    "creationFingerprint" CHAR(64) NOT NULL,
    "createdByUserId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LearningAcademyPromotion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LearningAcademyPromotionUse" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "promotionId" UUID NOT NULL,
    "purchaseId" UUID NOT NULL,
    "courseVersionId" UUID NOT NULL,
    "priceVersionId" UUID,
    "pricingSnapshot" JSONB NOT NULL,
    "enrollmentId" UUID,
    "buyerUserId" UUID NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'RESERVED',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "committedAt" TIMESTAMPTZ(3),
    "releasedAt" TIMESTAMPTZ(3),

    CONSTRAINT "LearningAcademyPromotionUse_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LearningAcademyPriceVersion_courseId_revision_idx" ON "LearningAcademyPriceVersion"("courseId", "revision");

-- CreateIndex
CREATE UNIQUE INDEX "LearningAcademyPriceVersion_scopeKey_revision_key" ON "LearningAcademyPriceVersion"("scopeKey", "revision");

-- CreateIndex
CREATE UNIQUE INDEX "LearningAcademyPromotion_code_key" ON "LearningAcademyPromotion"("code");

-- CreateIndex
CREATE INDEX "LearningAcademyPromotion_kind_active_idx" ON "LearningAcademyPromotion"("kind", "active");

-- CreateIndex
CREATE UNIQUE INDEX "LearningAcademyPromotion_createdByUserId_creationKey_key" ON "LearningAcademyPromotion"("createdByUserId", "creationKey");

-- CreateIndex
CREATE UNIQUE INDEX "LearningAcademyPromotionUse_purchaseId_key" ON "LearningAcademyPromotionUse"("purchaseId");

-- CreateIndex
CREATE UNIQUE INDEX "LearningAcademyPromotionUse_enrollmentId_key" ON "LearningAcademyPromotionUse"("enrollmentId");

-- CreateIndex
CREATE INDEX "LearningAcademyPromotionUse_promotionId_status_idx" ON "LearningAcademyPromotionUse"("promotionId", "status");

-- CreateIndex
CREATE INDEX "LearningAcademyPromotionUse_promotionId_buyerUserId_status_idx" ON "LearningAcademyPromotionUse"("promotionId", "buyerUserId", "status");

-- AddForeignKey
ALTER TABLE "LearningAcademyPriceVersion" ADD CONSTRAINT "LearningAcademyPriceVersion_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "LearningCourse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningAcademyPriceVersion" ADD CONSTRAINT "LearningAcademyPriceVersion_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningAcademyPromotion" ADD CONSTRAINT "LearningAcademyPromotion_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningAcademyPromotion" ADD CONSTRAINT "LearningAcademyPromotion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningAcademyPromotion" ADD CONSTRAINT "LearningAcademyPromotion_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningAcademyPromotionUse" ADD CONSTRAINT "LearningAcademyPromotionUse_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "LearningAcademyPromotion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningAcademyPromotionUse" ADD CONSTRAINT "LearningAcademyPromotionUse_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "FinancialPurchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningAcademyPromotionUse" ADD CONSTRAINT "LearningAcademyPromotionUse_courseVersionId_fkey" FOREIGN KEY ("courseVersionId") REFERENCES "LearningCourseVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningAcademyPromotionUse" ADD CONSTRAINT "LearningAcademyPromotionUse_priceVersionId_fkey" FOREIGN KEY ("priceVersionId") REFERENCES "LearningAcademyPriceVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningAcademyPromotionUse" ADD CONSTRAINT "LearningAcademyPromotionUse_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "LearningEnrollment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningAcademyPromotionUse" ADD CONSTRAINT "LearningAcademyPromotionUse_buyerUserId_fkey" FOREIGN KEY ("buyerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Additive price/promotion policy. Existing migration checksums and orders are untouched.
ALTER TABLE "LearningAcademyPromotion" ALTER COLUMN "courseIds" SET NOT NULL;
ALTER TABLE "LearningAcademyPriceVersion" ADD CONSTRAINT "AcademyPrice_values" CHECK (
  revision>0 AND "scopeKey"=COALESCE("courseId"::text,'DEFAULT')
  AND "individualCents" BETWEEN 0 AND 2000000000 AND "fiveCents" BETWEEN 0 AND 2000000000
  AND "followUpIndividualCents" BETWEEN 0 AND "individualCents" AND "followUpFiveCents" BETWEEN 0 AND "fiveCents"
  AND "vatRateBps" IN (0,900,2100) AND "vatTreatment" IN ('TAXABLE','EXEMPT')
  AND "taxStatus" IN ('TAX_REVIEW_REQUIRED','APPROVED')
  AND ("taxStatus"<>'APPROVED' OR length("taxReference")>=10)
  AND ("vatTreatment"<>'EXEMPT' OR ("vatRateBps"=0 AND "taxStatus"='APPROVED'))
);
CREATE TRIGGER "AcademyPrice_immutable" BEFORE UPDATE OR DELETE ON "LearningAcademyPriceVersion" FOR EACH ROW EXECUTE FUNCTION financial_immutable_record();
ALTER TABLE "LearningAcademyPromotion" ADD CONSTRAINT "AcademyPromotion_values" CHECK (
  revision>0 AND percentage BETWEEN 0 AND 100 AND length(label)>=3
  AND ((kind='ACCOUNT' AND "userId" IS NOT NULL AND "organizationId" IS NULL AND code IS NULL)
    OR (kind='ORGANIZATION' AND "organizationId" IS NOT NULL AND "userId" IS NULL AND code IS NULL)
    OR (kind='CODE' AND "userId" IS NULL AND "organizationId" IS NULL AND code ~ '^[A-Z0-9][A-Z0-9_-]{2,39}$'))
  AND ("validUntil" IS NULL OR "validFrom" IS NULL OR "validUntil">"validFrom")
  AND ("maximumUses" IS NULL OR "maximumUses">0) AND ("maximumPerAccount" IS NULL OR "maximumPerAccount">0)
  AND (quantity IS NULL OR quantity = 1) AND array_position("courseIds",NULL) IS NULL
);
CREATE FUNCTION academy_promotion_config_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
BEGIN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'ACADEMY_PROMOTION_HISTORY_REQUIRED'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('academy-commerce:pricing',0));
  IF EXISTS(SELECT 1 FROM unnest(NEW."courseIds") x WHERE NOT EXISTS(SELECT 1 FROM public."LearningCourse" c WHERE c.id=x))
    OR cardinality(NEW."courseIds")<>(SELECT count(DISTINCT x) FROM unnest(NEW."courseIds") x)
    THEN RAISE EXCEPTION 'ACADEMY_PROMOTION_COURSE_INVALID'; END IF;
  IF TG_OP='UPDATE' THEN
    IF NEW.id<>OLD.id OR NEW.kind<>OLD.kind OR NEW.code IS DISTINCT FROM OLD.code OR NEW."userId" IS DISTINCT FROM OLD."userId"
      OR NEW."organizationId" IS DISTINCT FROM OLD."organizationId" OR NEW."createdByUserId"<>OLD."createdByUserId"
      OR NEW."creationKey"<>OLD."creationKey" OR NEW."creationFingerprint"<>OLD."creationFingerprint"
      OR NEW."createdAt"<>OLD."createdAt" OR NEW.revision<>OLD.revision+1 THEN RAISE EXCEPTION 'ACADEMY_PROMOTION_IDENTITY_IMMUTABLE'; END IF;
    IF NEW."maximumUses" IS NOT NULL AND (SELECT count(*) FROM public."LearningAcademyPromotionUse" WHERE "promotionId"=NEW.id AND status IN ('RESERVED','COMMITTED'))>NEW."maximumUses"
      THEN RAISE EXCEPTION 'ACADEMY_PROMOTION_LIMIT_BELOW_USAGE'; END IF;
    IF NEW."maximumPerAccount" IS NOT NULL AND EXISTS(SELECT 1 FROM public."LearningAcademyPromotionUse" WHERE "promotionId"=NEW.id AND status IN ('RESERVED','COMMITTED') GROUP BY "buyerUserId" HAVING count(*)>NEW."maximumPerAccount")
      THEN RAISE EXCEPTION 'ACADEMY_PROMOTION_LIMIT_BELOW_USAGE'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "AcademyPromotion_guard" BEFORE INSERT OR UPDATE OR DELETE ON "LearningAcademyPromotion" FOR EACH ROW EXECUTE FUNCTION academy_promotion_config_guard();
ALTER TABLE "LearningAcademyPromotionUse" ADD CONSTRAINT "AcademyPromotionUse_state" CHECK (
 (status='RESERVED' AND "committedAt" IS NULL AND "releasedAt" IS NULL)
 OR (status='COMMITTED' AND "committedAt" IS NOT NULL AND "releasedAt" IS NULL)
 OR (status='RELEASED' AND "committedAt" IS NULL AND "releasedAt" IS NOT NULL));

-- The existing FinancialPurchase is the order; no second Academy order/seat/payment model.
CREATE FUNCTION academy_promotion_use_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
DECLARE p public."FinancialPurchase"%ROWTYPE; r public."LearningAcademyPromotion"%ROWTYPE; course_id uuid; expected_gross integer;
BEGIN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'ACADEMY_PROMOTION_HISTORY_REQUIRED'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('academy-commerce:pricing',0));
  SELECT * INTO STRICT p FROM public."FinancialPurchase" WHERE id=NEW."purchaseId";
  SELECT * INTO STRICT r FROM public."LearningAcademyPromotion" WHERE id=NEW."promotionId";
  SELECT "courseId" INTO STRICT course_id FROM public."LearningCourseVersion" WHERE id=NEW."courseVersionId";
  IF p.kind::text<>'ACADEMY_COURSE' OR p."createdByUserId"<>NEW."buyerUserId" OR p.credits<>0
    OR p."discountCodeSnapshot"->>'integration' IS DISTINCT FROM 'ACADEMY_PROMOTION_V1'
    OR p."discountCodeSnapshot"->>'versionId' IS DISTINCT FROM NEW."courseVersionId"::text
    OR NEW."pricingSnapshot"->'scheme'->>'id' IS DISTINCT FROM r.id::text
    OR NEW."pricingSnapshot"->'scheme' IS DISTINCT FROM p."discountCodeSnapshot"->'scheme'
    OR (NEW."pricingSnapshot"->>'quantity')::int IS DISTINCT FROM 1
    OR (NEW."pricingSnapshot"->>'formatVersion')::int IS DISTINCT FROM 1
    OR NEW."priceVersionId" IS NOT NULL
    THEN RAISE EXCEPTION 'ACADEMY_PROMOTION_PURCHASE_MISMATCH'; END IF;
  expected_gross := 14900-round(14900::numeric*(NEW."pricingSnapshot"->'scheme'->>'percentage')::int/100)::int;
  IF p."amountInclVatCents" IS DISTINCT FROM expected_gross
    OR (p."discountCodeSnapshot"->>'regularGrossCents')::int IS DISTINCT FROM 14900
    THEN RAISE EXCEPTION 'ACADEMY_PROMOTION_AMOUNT_MISMATCH'; END IF;
  IF NEW."enrollmentId" IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public."LearningEnrollment" e WHERE e.id=NEW."enrollmentId" AND e."userId"=NEW."buyerUserId" AND e."courseVersionId"=NEW."courseVersionId")
    THEN RAISE EXCEPTION 'ACADEMY_PROMOTION_ENROLLMENT_MISMATCH'; END IF;
  IF TG_OP='INSERT' THEN
    IF NEW.status<>'RESERVED' OR NEW."enrollmentId" IS NOT NULL OR NOT r.active
      OR (r."validFrom" IS NOT NULL AND r."validFrom">statement_timestamp()) OR (r."validUntil" IS NOT NULL AND r."validUntil"<=statement_timestamp())
      OR (r.quantity IS NOT NULL AND r.quantity<>1) OR (cardinality(r."courseIds")>0 AND NOT(course_id=ANY(r."courseIds")))
      OR (r.kind='ACCOUNT' AND r."userId"<>NEW."buyerUserId") OR (r.kind='ORGANIZATION' AND r."organizationId" IS DISTINCT FROM p."organizationId")
      OR (NEW."pricingSnapshot"->'scheme'->>'revision')::int IS DISTINCT FROM r.revision
      OR (NEW."pricingSnapshot"->'scheme'->>'percentage')::int IS DISTINCT FROM r.percentage
      THEN RAISE EXCEPTION 'ACADEMY_PROMOTION_NOT_APPLICABLE'; END IF;
    IF r."maximumUses" IS NOT NULL AND (SELECT count(*) FROM public."LearningAcademyPromotionUse" WHERE "promotionId"=r.id AND status IN ('RESERVED','COMMITTED'))>=r."maximumUses"
      THEN RAISE EXCEPTION 'ACADEMY_PROMOTION_LIMIT'; END IF;
    IF r."maximumPerAccount" IS NOT NULL AND (SELECT count(*) FROM public."LearningAcademyPromotionUse" WHERE "promotionId"=r.id AND "buyerUserId"=NEW."buyerUserId" AND status IN ('RESERVED','COMMITTED'))>=r."maximumPerAccount"
      THEN RAISE EXCEPTION 'ACADEMY_PROMOTION_ACCOUNT_LIMIT'; END IF;
  ELSE
    IF (to_jsonb(NEW)-ARRAY['status','committedAt','releasedAt','enrollmentId']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','committedAt','releasedAt','enrollmentId'])
      THEN RAISE EXCEPTION 'ACADEMY_PROMOTION_USE_IMMUTABLE'; END IF;
    IF OLD.status='COMMITTED' AND NEW.status='COMMITTED' AND OLD."enrollmentId" IS NULL AND NEW."enrollmentId" IS NOT NULL
      AND NEW."committedAt"=OLD."committedAt" AND NEW."releasedAt" IS NOT DISTINCT FROM OLD."releasedAt" AND p.status::text='PAID' THEN RETURN NEW; END IF;
    IF OLD.status<>'RESERVED' OR NEW.status NOT IN ('COMMITTED','RELEASED') OR NEW."enrollmentId" IS DISTINCT FROM OLD."enrollmentId"
      THEN RAISE EXCEPTION 'ACADEMY_PROMOTION_USE_IMMUTABLE'; END IF;
    IF NEW.status='COMMITTED' AND p.status::text<>'PAID' THEN RAISE EXCEPTION 'ACADEMY_PAYMENT_REQUIRED'; END IF;
    IF NEW.status='RELEASED' AND p.status::text NOT IN ('CANCELED','FAILED','EXPIRED') THEN RAISE EXCEPTION 'ACADEMY_PAYMENT_RECONCILIATION_REQUIRED'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "AcademyPromotionUse_guard" BEFORE INSERT OR UPDATE OR DELETE ON "LearningAcademyPromotionUse" FOR EACH ROW EXECUTE FUNCTION academy_promotion_use_guard();

CREATE FUNCTION academy_promotion_purchase_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW."discountCodeSnapshot"->>'integration'='ACADEMY_PROMOTION_V1' AND NOT EXISTS(SELECT 1 FROM public."LearningAcademyPromotionUse" u WHERE u."purchaseId"=NEW.id) THEN RAISE EXCEPTION 'ACADEMY_PROMOTION_USE_REQUIRED'; END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER "AcademyPromotionPurchase_use" AFTER INSERT OR UPDATE ON "FinancialPurchase" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION academy_promotion_purchase_guard();

-- Preserve the existing credit/Pro/pilot contracts; only marked promotion purchases
-- gain a separate branch, backed by the deferred promotion-use constraint above.
ALTER TABLE "FinancialPurchase" DROP CONSTRAINT "FinancialPurchase_kind_credits_check",
 ADD CONSTRAINT "FinancialPurchase_kind_credits_check" CHECK (
 (kind = 'CREDIT_PACKAGE' AND credits > 0 AND "organizationId" IS NOT NULL)
 OR (kind = 'PRO_SUBSCRIPTION' AND credits = 0 AND "organizationId" IS NOT NULL)
 OR (kind::text = 'ACADEMY_COURSE' AND credits = 0 AND "amountInclVatCents" > 0 AND "discountCodeId" IS NOT NULL)
 OR (kind::text = 'ACADEMY_COURSE' AND credits = 0 AND "amountInclVatCents" >= 0
     AND "discountCodeId" IS NULL AND "packageSku" = 'ACADEMY_PROMOTION'
     AND COALESCE("discountCodeSnapshot"->>'integration' = 'ACADEMY_PROMOTION_V1', false))
 );
