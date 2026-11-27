const ediService = require("../services/ediService");

const {
    successResponse,
    errorResponse
} = require("../middlewares/responseHandler");

const getEDIList = async (req, res) => {
    try {

        const data = await ediService.getEDIList();

        return successResponse(
            res,
            data,
            "EDI List Fetched Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const getEDIDetails = async (req, res) => {
    try {

        const { ediNumber } = req.params;

        const data = await ediService.getEDIDetails(
            ediNumber
        );

        return successResponse(
            res,
            data,
            "EDI Details Fetched Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const getPartDetails = async (req, res) => {
    try {

        const { ediNumber, partId } = req.params;

        const data = await ediService.getPartDetails(
            ediNumber,
            partId
        );

        return successResponse(
            res,
            data,
            "Part Details Fetched Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const storeMaterial = async (req, res) => {
    try {

        const {
            ediNumber,
            userId,
            parts
        } = req.body;

        const data = await ediService.storeMaterial(
            ediNumber,
            userId,
            parts
        );

        return successResponse(
            res,
            data,
            "Material Stored Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );
    }
};

const validateQuantity = async (req, res) => {
    try {

        const result = await ediService.validateQuantity(
            req.body
        );

        return successResponse(
            res,
            result,
            "Quantity Validated Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const getMaterialStatus = async (req, res) => {
    try {

        const { partID } = req.params;

        const data = await ediService.getMaterialStatus(
            partID
        );

        return successResponse(
            res,
            data,
            "Material Status Fetched Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const getValidatedMaterials = async (
    req,
    res
) => {
    try {

        const data =
            await ediService.getValidatedMaterials();

        return successResponse(
            res,
            data,
            "Validated Materials Fetched Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const commitValidatedMaterial = async (req, res) => {
    try {

        const { BatchID, PartID } = req.body;

        if (!BatchID || !PartID) {
            return errorResponse(
                res,
                "BatchID and PartID are required"
            );
        }

        const updatedCount =
            await ediService.commitValidatedMaterial(
                BatchID,
                PartID
            );

        if (updatedCount === 0) {
            return errorResponse(
                res,
                "No matching audit record found with Status 1"
            );
        }

        return successResponse(
            res,
            { updatedCount },
            "Material committed successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const bypassMaterial = async (req, res) => {
    try {

        const result = await ediService.bypassMaterial(
            req.body
        );

        return successResponse(
            res,
            result,
            "Material Bypassed Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const confirmIQC = async (req, res) => {
    try {

        const result = await ediService.confirmIQC(
            req.body
        );

        return successResponse(
            res,
            result,
            "IQC Confirmed Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const sampleCollection = async (req, res) => {
    try {

        const result = await ediService.sampleCollection(
            req.body
        );

        return successResponse(
            res,
            result,
            "Sample Collected Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const getIQCHoldList = async (req, res) => {
    try {

        const data =
            await ediService.getIQCHoldList();

        return successResponse(
            res,
            data,
            "IQC Hold List Fetched Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const iqcCleared = async (req, res) => {
    try {

        const result =
            await ediService.iqcCleared(req.body);

        return successResponse(
            res,
            result,
            "IQC Cleared Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const iqcFailed = async (req, res) => {
    try {

        const result =
            await ediService.iqcFailed(req.body);

        return successResponse(
            res,
            result,
            "IQC Failed Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const getIQCClearedList = async (req, res) => {
    try {

        const data =
            await ediService.getIQCClearedList();

        return successResponse(
            res,
            data,
            "IQC Cleared Materials Fetched Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const getGapMaterials = async (req, res) => {
    try {

        const data =
            await ediService.getGapMaterials();

        return successResponse(
            res,
            data,
            "Gap Materials Fetched Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const getHoldMaterialList = async (req, res) => {
    try {

        const data = await ediService.getHoldMaterialList();

        return successResponse(
            res,
            data,
            "Hold Material List Fetched Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const confirmHoldMaterial = async (req, res) => {
    try {

        const {
            EDINumber,
            PartID,
            HoldOk,
            HoldRejected,
            LastUpdatedBy
        } = req.body;

        if (!EDINumber || !PartID) {
            return errorResponse(
                res,
                "EDINumber and PartID are required"
            );
        }

        if (
            HoldOk === undefined ||
            HoldRejected === undefined
        ) {
            return errorResponse(
                res,
                "HoldOk and HoldRejected are required"
            );
        }

        const data = await ediService.confirmHoldMaterial({
            EDINumber,
            PartID,
            HoldOk,
            HoldRejected,
            LastUpdatedBy: req.user?.UserID || null
        });

        return successResponse(
            res,
            data,
            "Hold Material Confirmed Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

const confirmAuditList = async (req, res) => {
    try {

        const result = await ediService.confirmAuditList(
            req.body
        );

        return successResponse(
            res,
            result,
            "IQC Confirmed Successfully"
        );

    } catch (error) {

        return errorResponse(
            res,
            error.message
        );

    }
};

module.exports = {
    getEDIList,
    getEDIDetails,
    getPartDetails,
    storeMaterial,
    getMaterialStatus,
    validateQuantity,
    getValidatedMaterials,
    commitValidatedMaterial,
    bypassMaterial,
    confirmIQC,
    sampleCollection,   
    getIQCHoldList,
    iqcCleared,
    getIQCClearedList,
    getGapMaterials,
    iqcFailed,
    confirmAuditList,
    getHoldMaterialList,
    confirmHoldMaterial
};