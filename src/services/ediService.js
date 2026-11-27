const ediRepository = require("../repositories/ediRepository");

const getEDIList = async () => {

    return await ediRepository.getEDIList();

};

const getEDIDetails = async (ediNumber) => {

    if (!ediNumber) {
        throw new Error("EDI Number is required");
    }

    return await ediRepository.getEDIDetails(
        ediNumber
    );
};

const getPartDetails = async (
    ediNumber,
    partId
) => {

    if (!ediNumber) {
        throw new Error("EDI Number is required");
    }

    if (!partId) {
        throw new Error("Part ID is required");
    }

    return await ediRepository.getPartDetails(
        ediNumber,
        partId
    );
};

const storeMaterial = async (
    ediNumber,
    userId,
    parts
) => {

    if (!ediNumber) {
        throw new Error("EDI Number is required");
    }

    if (!userId) {
        throw new Error("User ID is required");
    }

    if (!parts || !Array.isArray(parts) || parts.length === 0) {
        throw new Error("Parts are required");
    }

    const result = [];

    for (const part of parts) {

        const data = await ediRepository.storeMaterial(
            ediNumber,
            part.partId,
            userId
        );

        result.push(data);
    }

    return result;
};

const confirmIQC = async (data) => {

    const {
        ediNumber,
        partId
    } = data;

    if (!ediNumber)
        throw new Error("EDI Number is required");

    if (!partId)
        throw new Error("Part ID is required");

    return await ediRepository.confirmIQC(
        ediNumber,
        partId
    );
};

const validateQuantity = async (data) => {

    const {
        ediNumber,
        partId,
        receivedQty,
        userId,
        remark
    } = data;

    if (!ediNumber)
        throw new Error("EDI Number is required");

    if (!partId)
        throw new Error("Part ID is required");

    if (receivedQty == null)
        throw new Error("Received Quantity is required");

    return await ediRepository.validateQuantity(
        ediNumber,
        partId,
        receivedQty,
        userId,
        remark
    );
};

const getMaterialStatus = async (partID) => {

    if (!partID) {
        throw new Error("PartID is required");
    }

    return await ediRepository.getMaterialStatus(
        partID
    );
};

const getValidatedMaterials = async () => {

        return await ediRepository.getValidatedMaterials();

};


const commitValidatedMaterial = async (batchId, partId) => {

    return await ediRepository.commitValidatedMaterial(
        batchId,
        partId
    );

};


const bypassMaterial = async (data) => {

    const {
        ediNumber,
        partId,
        userId
    } = data;

    if (!ediNumber)
        throw new Error("EDI Number is required");

    if (!partId)
        throw new Error("Part ID is required");

    if (!userId)
        throw new Error("User ID is required");

    return await ediRepository.bypassMaterial(
        ediNumber,
        partId,
        userId
    );

};


const sampleCollection = async (data) => {

    const { batchId, partId, skuId, userId } = data;

    if (!batchId) throw new Error("Batch ID is required");
    if (!partId)  throw new Error("Part ID is required");
    if (!skuId)   throw new Error("SKU ID is required");
    if (!userId)  throw new Error("User ID is required");

    return await ediRepository.sampleCollection(
        batchId,
        partId,
        skuId,
        userId
    );
};

// const sampleCollection = async (data) => {

//     const {
//         batchId,
//         partId,
//         userId
//     } = data;

//     if (!batchId)
//         throw new Error("Batch ID is required");

//     if (!partId)
//         throw new Error("Part ID is required");

//     if (!userId)
//         throw new Error("User ID is required");

//     return await ediRepository.sampleCollection(
//         batchId,
//         partId,
//         userId
//     );

// };

const getIQCHoldList = async () => {

    return await ediRepository.getIQCHoldList();

};

const iqcCleared = async (data) => {

    const {
        ediNumber,
        partId,
        userId
    } = data;

    if (!ediNumber)
        throw new Error("EDI Number is required");

    if (!partId)
        throw new Error("Part ID is required");

    if (!userId)
        throw new Error("User ID is required");

    return await ediRepository.iqcCleared(
        ediNumber,
        partId,
        userId
    );
};

const iqcFailed = async (data) => {

    const {
        ediNumber,
        partId,
        userId
    } = data;

    if (!ediNumber)
        throw new Error("EDI Number is required");

    if (!partId)
        throw new Error("Part ID is required");

    if (!userId)
        throw new Error("User ID is required");

    return await ediRepository.iqcFailed(
        ediNumber,
        partId,
        userId
    );
};

const iqcFailedCheck = async (data) => {

    const {
        ediNumber,
        partId,
        userId,
        okQty,
        nokQty
    } = data;

    if (!ediNumber)
        throw new Error("EDI Number is required");

    if (!partId)
        throw new Error("Part ID is required");

    if (!userId)
        throw new Error("User ID is required");

    return await ediRepository.iqcFailed(
        ediNumber,
        partId,
        userId
    );
};

const getIQCClearedList = async () => {

    return await ediRepository.getIQCClearedList();

};

const getGapMaterials = async () => {

    return await ediRepository.getGapMaterials();

};

const getHoldMaterialList = async () => {

    return await ediRepository.getHoldMaterialList();

};

const confirmHoldMaterial = async ({
    EDINumber,
    PartID,
    HoldOk,
    HoldRejected,
    LastUpdatedBy
}) => {

    return await ediRepository.confirmHoldMaterial({
        EDINumber,
        PartID,
        HoldOk,
        HoldRejected,
        LastUpdatedBy
    });

};

const confirmAuditList = async (data) => {

    const {
        auditListID,
        auditInstanceID,
        batchId,
        userId,
        remark,
        holdQty,
        rejectedQty,
        okQty,
        sampleLevel,
        sampleSize,
        NokSample
    } = data;

    if (!auditListID) {
        throw new Error("AuditListID is required");
    }

    if (!auditInstanceID) {
        throw new Error("AuditInstanceID is required");
    }

    if (!batchId) {
        throw new Error("Batch ID is required");
    }

    if (!userId) {
        throw new Error("User ID is required");
    }


    if (holdQty === undefined || holdQty === null) {
        throw new Error("Hold Qty is required");
    }

    if (rejectedQty === undefined || rejectedQty === null) {
        throw new Error("Rejected Qty is required");
    }

    if (okQty === undefined || okQty === null) {
        throw new Error("OK Qty is required");
    }

    if (!sampleLevel) {
        throw new Error("Sample Level is required");
    }

    if (!sampleSize) {
        throw new Error("Sample Size is required");
    }

    if (NokSample === undefined || NokSample === null) {
        throw new Error("Nok Sample is required");
    }

    return await ediRepository.confirmAuditList(
        auditListID,
        auditInstanceID,
        batchId,
        userId,
        remark,
        holdQty,
        rejectedQty,
        okQty,
        sampleLevel,
        sampleSize,
        NokSample
    );
};

module.exports = {
    getEDIList,
    getEDIDetails,
    getPartDetails,
    storeMaterial,
    confirmIQC,
    validateQuantity,
    getMaterialStatus,
    getValidatedMaterials,
    commitValidatedMaterial,
    bypassMaterial,
    sampleCollection,
    getIQCHoldList,
    iqcCleared,
    iqcFailed,
    getIQCClearedList,
    getGapMaterials,
    getHoldMaterialList,
    confirmHoldMaterial,
    confirmAuditList
};