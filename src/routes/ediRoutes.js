const express = require("express");
const router = express.Router();

const ediController = require("../controllers/ediController");


router.get(
    "/gap-materials",
    ediController.getGapMaterials
);

router.get(
    "/iqc-cleared",
    ediController.getIQCClearedList
);

router.get(
    "/hold-materials",
    ediController.getHoldMaterialList
);

router.get(
    "/iqc-hold",
    ediController.getIQCHoldList
);

router.get(
    "/validated",
    ediController.getValidatedMaterials
);

router.post(
    "/confirmIQC",
    ediController.confirmIQC
);

router.post(
    "/validate",
    ediController.validateQuantity
);

router.get(
    "/:ediNumber/part/:partId",
    ediController.getPartDetails
);

router.post(
    "/confirm-audit-list",
    ediController.confirmAuditList
);

router.get(
    "/validated",
    ediController.getValidatedMaterials
);


router.post(
    "/commit",
    ediController.commitValidatedMaterial
);

router.get(
    "/material-status/:partID",
    ediController.getMaterialStatus
);

router.get(
    "/:ediNumber",
    ediController.getEDIDetails
);

router.post(
    "/store",
    ediController.storeMaterial
);

router.get(
    "/",
    ediController.getEDIList
);

router.post(
    "/bypass",
    ediController.bypassMaterial
);

router.post(
    "/sample-collection",
    ediController.sampleCollection
);

router.post(
    "/iqc-cleared",
    ediController.iqcCleared
);
router.post(
    "/iqc-failed",
    ediController.iqcFailed
);

router.post(
    "/confirm-hold-material",
    ediController.confirmHoldMaterial
);



module.exports = router;