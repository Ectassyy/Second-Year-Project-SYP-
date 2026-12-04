const router = require("express").Router();
const c = require("../controllers/admin.controller");
const { authenticate, authorize } = require("../middleware/auth");
const { validate, schemas } = require("../middleware/validate");

// Every admin route needs a signed-in ADMIN.
router.use(authenticate, authorize("ADMIN"));

router.get("/stats", c.stats);
router.get("/businesses", c.listBusinesses);
router.get("/businesses/:id", c.getBusiness);
router.patch("/businesses/:id/verification", validate(schemas.verifyDecision), c.decide);
router.get("/documents/:id/file", c.documentFile);

module.exports = router;
