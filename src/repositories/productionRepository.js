const { sql } = require("../config/db");

const getLatestTicketID = async () => {

    const result = await new sql.Request().query(`
        SELECT ISNULL(MAX(TicketID), 0) + 1 AS TicketID
        FROM TicketManagement
    `);

    return result.recordset[0];
};

const getTicketReasons = async () => {

    const result = await new sql.Request().query(`
        SELECT
            TR.UID,
            TR.ReasonName,
            TR.DepartmentID,
            D.DepartmentName,
            TR.Priority
        FROM Config_TicketReason TR
        INNER JOIN Config_Department D
            ON TR.DepartmentID = D.DepartmentID
        ORDER BY
            TR.UID
    `);

    return result.recordset;
};

const getTicketReasonRequiredFields = async (reasonName) => {
 
    const request = new sql.Request();
 
    request.input("ReasonName", sql.NVarChar(100), reasonName);
 
    const result = await request.query(`
        SELECT TOP (1) *
        FROM Config_TicketReason
        WHERE ReasonName = @ReasonName
        ORDER BY UID
    `);
 
    const metadataColumns = new Set([
        "UID",
        "DepartmentID",
        "ReasonName",
        "Priority"
    ]);
    const builtInColumns = new Set([
        "IsPokaYoka",
        "IsEngineNO",
        "IsStationID",
        "IsPartID",
        "IsEquipmentID",
        "IsBreakdownID"
    ]);
 
    return result.recordset.map(row => ({
        ...row,
        additionalFields: Object.entries(row)
            .filter(([columnName, value]) =>
                !metadataColumns.has(columnName) &&
                !builtInColumns.has(columnName) &&
                Number(value) === 1
            )
            .map(([columnName]) => {
                const fieldName = columnName.replace(/^Is/, "").replace(/ID$/, "");
                const label = fieldName
                    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
                    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
                    .replace(/^./, character => character.toUpperCase());
                const payloadName = columnName.replace(/^Is/, "");
 
                return {
                    columnName,
                    label,
                    payloadKey: payloadName.charAt(0).toLowerCase() + payloadName.slice(1)
                };
            })
    }));
};

const getDepartments = async () => {

    const result = await new sql.Request().query(`
        SELECT
            DepartmentID,
            DepartmentName,
            DepartmentDesc
        FROM Config_Department
        ORDER BY DepartmentName
    `);

    return result.recordset;
};

const createTicketNotifySubmit = async ({
    lineId,
    stationId,
    activityId,
    partId,
    equipmentId,
    breakdownId,
    engineNo,
    userId,
    reasonId,
    remark,
    expectedClosure,
    actionBy,
    role
}) => {

    const request = new sql.Request();

    request.input("LineID", sql.Int, lineId);
    request.input("StationID", sql.Int, stationId);
    request.input("ActivityID", sql.Int, activityId ?? null);
    request.input("PartID", sql.NVarChar(20), partId ?? null);
    request.input("EquipmentID", sql.Int, equipmentId ?? null);
    request.input("BreakdownID", sql.Int, breakdownId ?? null);
    request.input("EngineNo", sql.NVarChar(14), engineNo ?? null);
    request.input("UserID", sql.NVarChar(50), userId);
    request.input("ReasonID", sql.Int, reasonId);
    request.input("Remark", sql.NVarChar(sql.MAX), remark ?? null);
    request.input("ExpectedClosure", sql.DateTime, expectedClosure ?? null);
    request.input("ActionBy", sql.NVarChar(50), actionBy);
    request.input("Role", sql.NVarChar(50), role);

    const result = await request.query(`
        SET NOCOUNT ON;

        BEGIN TRY

            BEGIN TRANSACTION;

            DECLARE @TicketID INT;
            DECLARE @ReasonName NVARCHAR(100);
            DECLARE @DepartmentID INT;
            DECLARE @DepartmentName NVARCHAR(100);

            /* =====================================================
               1. Get User Department
               ===================================================== */

            SELECT TOP 1
                @DepartmentID = U.DepartmentID
            FROM Config_User U
            WHERE U.UserID = @UserID;

            IF @DepartmentID IS NULL
            BEGIN
                THROW 50001, 'User not found or DepartmentID not configured', 1;
            END;


            /* =====================================================
               2. Get Department Name
               ===================================================== */

            SELECT TOP 1
                @DepartmentName = D.DepartmentName
            FROM Config_Department D
            WHERE D.DepartmentID = @DepartmentID;

            IF @DepartmentName IS NULL
            BEGIN
                THROW 50002, 'Department not found for UserID', 1;
            END;


            /* =====================================================
               3. Get Reason Name
               ===================================================== */

            SELECT TOP 1
                @ReasonName = ReasonName
            FROM Config_TicketReason
            WHERE UID = @ReasonID;

            IF @ReasonName IS NULL
            BEGIN
                THROW 50003, 'Reason not found for ReasonID', 1;
            END;


            /* =====================================================
               4. Generate New TicketID
               ===================================================== */

            SELECT
                @TicketID = ISNULL(MAX(TicketID), 0) + 1
            FROM TicketManagement;


            /* =====================================================
               5. Insert TicketManagement
               ===================================================== */

            INSERT INTO TicketManagement
            (
                TicketID,
                TimeStamp,
                LineID,
                StationID,
                ActivityID,
                PartID,
                EquipmentID,
                BreakdownID,
                EngineNo,
                RaiseBy,
                Reason,
                ActionBy,
                Remark,
                TrackingSeqNo,
                ExpectedClosure,
                TicketStatus,
                UpdatedBy    
            )
            VALUES
            (
                @TicketID,
                GETDATE(),
                @LineID,
                @StationID,
                @ActivityID,
                @PartID,
                @EquipmentID,
                @BreakdownID,
                @EngineNo,
                @DepartmentName,
                @ReasonName,
                @ActionBy,
                @Remark,
                1,
                @ExpectedClosure,
                1,
                @UserID 
            );


            /* =====================================================
               6. Insert NotificationManagement
               ===================================================== */

            INSERT INTO NotificationManagement
            (
                NotificationDesc,
                TimeStamp,
                RaiseBy,
                Category,
                LineID,
                StationID,
                Role,
                Status
            )
            VALUES
            (
                @ReasonName,
                GETDATE(),
                @UserID,
                @ActionBy,
                @LineID,
                @StationID,
                @Role,
                1
            );


            /* =====================================================
               7. Return Created Ticket
               ===================================================== */

            SELECT
                UID,
                TicketID,
                TimeStamp,
                LineID,
                StationID,
                ActivityID,
                PartID,
                EquipmentID,
                BreakdownID,
                EngineNo,
                RaiseBy,
                Reason,
                ActionBy,
                Remark,
                TrackingSeqNo,
                ExpectedClosure,
                TicketStatus,
                UpdatedBy
            FROM TicketManagement
            WHERE TicketID = @TicketID;


            /* =====================================================
               8. Return Created Notification
               ===================================================== */

            SELECT TOP 1
                NotificationID,
                NotificationDesc,
                TimeStamp,
                RaiseBy,
                Category,
                LineID,
                StationID,
                Role,
                Status
            FROM NotificationManagement
            WHERE RaiseBy = @UserID
              AND LineID = @LineID
              AND StationID = @StationID
              AND NotificationDesc = @ReasonName
            ORDER BY NotificationID DESC;


            /* =====================================================
               9. Return Additional Information
               ===================================================== */

            SELECT
                @TicketID AS TicketID,
                @DepartmentID AS DepartmentID,
                @DepartmentName AS RaiseBy,
                @ReasonID AS ReasonID,
                @ReasonName AS ReasonName;


            COMMIT TRANSACTION;

        END TRY

        BEGIN CATCH

            IF @@TRANCOUNT > 0
                ROLLBACK TRANSACTION;

            THROW;

        END CATCH;
    `);

    return {
        ticket: result.recordsets[0][0],
        notification: result.recordsets[1][0],
        details: result.recordsets[2][0]
    };
};

const getOpenProductionTickets = async () => {
 
    const result = await new sql.Request().query(`
       SELECT
            TM.TicketID, TM.TimeStamp, TM.TrackingSeqNo,
            TM.LineID, L.LineName,
            TM.StationID, S.StationName,
            TM.RaiseBy, TM.ActionBy,
            TM.Reason, TM.Remark, TM.ExpectedClosure, TM.TicketStatus,
            CASE WHEN TM.RaiseBy = 'Production' THEN 'My' ELSE 'Other' END AS TicketType
        FROM TicketManagement TM
        INNER JOIN TicketManagement T1                -- the first tracking row of the ticket
                ON T1.TicketID = TM.TicketID
               AND T1.TrackingSeqNo = 1
        LEFT JOIN Config_Line L    ON TM.LineID = L.LineID
        LEFT JOIN Config_Station S ON TM.StationID = S.StationID
        WHERE TM.TicketStatus = 1
          AND (TM.RaiseBy = 'Production' OR TM.ActionBy = 'Production')
          AND (
                TM.TrackingSeqNo = 1
                OR EXISTS (                           -- show other rows only if something changed
                    SELECT 1
                    FROM TicketManagement T2
                    WHERE T2.TicketID = TM.TicketID
                      AND T2.TrackingSeqNo > 1
                      AND (   ISNULL(T2.RaiseBy,  '') <> ISNULL(T1.RaiseBy,  '')
                           OR ISNULL(T2.ActionBy, '') <> ISNULL(T1.ActionBy, ''))
                )
              )
        ORDER BY TM.TimeStamp DESC, TM.TicketID, TM.TrackingSeqNo;
    `);
 
    return result.recordset;
};

const getTicketDetails = async (ticketId) => {
 
    const request = new sql.Request();
 
    request.input("TicketID", sql.Int, ticketId);
 
    const result = await request.query(`
          /* 1) Ticket tracking rows (no escalation join, so no duplication) */
        SELECT
            TM.UID,
            TM.TicketID,
            TM.TimeStamp,
            TM.LineID,
            L.LineName,
            TM.StationID,
            S.StationName,
            TM.ActivityID,
            TM.PartID,
            TM.EquipmentID,
            TM.BreakdownID,
            TM.EngineNo,
            TM.RaiseBy,
            TM.Reason,
            TM.ActionBy,
            TM.Remark,
            TM.TrackingSeqNo,
            TM.ExpectedClosure,
            TM.TicketStatus,
            TM.UpdatedBy AS RemarkedBy,
            U.UserName AS updateByName,
            U.DepartmentID AS UpdateByDepartment,
            D.DepartmentName AS UpdateByDepartmentName,
            (
                SELECT TOP 1 LT.ActionBy
                FROM TicketManagement LT
                WHERE LT.TicketID = TM.TicketID
                ORDER BY LT.TrackingSeqNo DESC
            ) AS LastActionBy
        FROM TicketManagement TM
        INNER JOIN Config_User U ON TM.UpdatedBy = U.UserID
        INNER JOIN Config_Department D ON U.DepartmentID = D.DepartmentID
        INNER JOIN Config_Line L ON TM.LineID = L.LineID
        INNER JOIN Config_Station S ON TM.StationID = S.StationID
        WHERE TM.TicketID = @TicketID
        ORDER BY TM.TrackingSeqNo;

        /* 2) Every escalation for this ticket */
        SELECT
            TE.UID,
            TE.TicketID,
            TE.EscalationBy,
            EB.UserName AS EscalationByName,
            TE.EscalationTo,
            ET.UserName AS EscalationToName,
            ET.EmailID AS EscalationToEmail,
            TE.EscalationRemark,
            TE.EscalationAt,
            TE.EscalationToRemark
        FROM TicketEscalation TE
        LEFT JOIN Config_User EB ON TE.EscalationBy = EB.UserID
        LEFT JOIN Config_User ET ON TE.EscalationTo = ET.UserID
        WHERE TE.TicketID = @TicketID
        ORDER BY TE.EscalationAt ASC;
    `);
 
        return {
        ticketDetails: result.recordsets[0],
        escalations: result.recordsets[1]
    };
};

        //        SELECT
        //     TM.UID,
        //     TM.TicketID,
        //     TM.TimeStamp,
        //     TM.LineID,
        //     L.LineName,
        //     TM.StationID,
        //     S.StationName,
        //     TM.ActivityID,
        //     TM.PartID,
        //     TM.EquipmentID,
        //     TM.BreakdownID,
        //     TM.EngineNo,
        //     TM.RaiseBy,
        //     TM.Reason,
        //     TM.ActionBy,
        //     TM.Remark,
        //     TM.TrackingSeqNo,
        //     TM.ExpectedClosure,
        //     TM.TicketStatus,
        //     TM.UpdatedBy AS RemarkedBy,
        //     U.UserName As updateByName,
        //     U.DepartmentID As UpdateByDepartment,
        //     D.DepartmentName As UpdateByDepartmentName,

        //     /* NEW: ActionBy of the latest tracking row for this ticket */
        //     (
        //         SELECT TOP 1 L.ActionBy
        //         FROM TicketManagement L
        //         WHERE L.TicketID = TM.TicketID
        //         ORDER BY L.TrackingSeqNo DESC
        //     ) AS LastActionBy
        // FROM TicketManagement TM
        // inner JOIN Config_User U ON TM.UpdatedBy = U.UserID
        // inner JOIN Config_Department D ON U.DepartmentID = D.DepartmentID
        // inner Join Config_Line L ON TM.LineID = L.LineID
        // inner Join Config_Station S ON TM.StationID = S.StationID
        // WHERE TM.TicketID = @TicketID
 
const openTicketNotify = async ({
    ticketId,
    userId,
    remark,
    actionBy
}) => {

    const request = new sql.Request();

    request.input("TicketID", sql.Int, Number(ticketId));
    request.input("UserID", sql.NVarChar(50), userId);
    request.input("Remark", sql.NVarChar(sql.MAX), remark ?? null);
    request.input("ActionBy", sql.NVarChar(50), actionBy);

    const result = await request.query(`
        SET NOCOUNT ON;

        BEGIN TRY

            BEGIN TRANSACTION;

            DECLARE @DepartmentID INT;
            DECLARE @DepartmentName NVARCHAR(100);
            DECLARE @TrackingSeqNo INT;

            DECLARE @LineID INT;
            DECLARE @StationID INT;
            DECLARE @Reason NVARCHAR(100);
            DECLARE @NotificationID INT;

            /* =====================================================
               1. Check Ticket Exists
               ===================================================== */

            IF NOT EXISTS
            (
                SELECT 1
                FROM TicketManagement
                WHERE TicketID = @TicketID
            )
            BEGIN
                THROW 50001, 'TicketID not found', 1;
            END;


            /* =====================================================
               2. Check Ticket is Open
               ===================================================== */

            IF NOT EXISTS
            (
                SELECT 1
                FROM TicketManagement
                WHERE TicketID = @TicketID
                  AND TicketStatus = 1
            )
            BEGIN
                THROW 50002, 'Ticket is already closed', 1;
            END;


            /* =====================================================
               3. Get User Department
               ===================================================== */

            SELECT TOP 1
                @DepartmentID = U.DepartmentID
            FROM Config_User U
            WHERE U.UserID = @UserID;

            IF @DepartmentID IS NULL
            BEGIN
                THROW 50003, 'User not found or DepartmentID not configured', 1;
            END;


            /* =====================================================
               4. Get Department Name
               ===================================================== */

            SELECT TOP 1
                @DepartmentName = D.DepartmentName
            FROM Config_Department D
            WHERE D.DepartmentID = @DepartmentID;

            IF @DepartmentName IS NULL
            BEGIN
                THROW 50004, 'Department not found for UserID', 1;
            END;


            /* =====================================================
               5. Get Next Tracking Sequence
               ===================================================== */

            SELECT
                @TrackingSeqNo = ISNULL(MAX(TrackingSeqNo), 0) + 1
            FROM TicketManagement WITH (UPDLOCK, HOLDLOCK)
            WHERE TicketID = @TicketID;

            /* 5b. Read last tracking row (before inserting the new one) */
            SELECT TOP 1
                @LineID        = LineID,
                @StationID     = StationID,
                @Reason        = Reason
            FROM TicketManagement
            WHERE TicketID = @TicketID
            ORDER BY TrackingSeqNo DESC;


            /* =====================================================
               6. Insert New Ticket Tracking Entry
               ===================================================== */

            INSERT INTO TicketManagement
            (
                TicketID,
                TimeStamp,
                LineID,
                StationID,
                ActivityID,
                PartID,
                EquipmentID,
                BreakdownID,
                EngineNo,
                RaiseBy,
                Reason,
                ActionBy,
                Remark,
                TrackingSeqNo,
                ExpectedClosure,
                TicketStatus,
                UpdatedBy
            )
            SELECT TOP 1
                TicketID,
                GETDATE(),
                LineID,
                StationID,
                ActivityID,
                PartID,
                EquipmentID,
                BreakdownID,
                EngineNo,
                @DepartmentName,
                Reason,
                @ActionBy,
                @Remark,
                @TrackingSeqNo,
                ExpectedClosure,
                1,
                @UserID
            FROM TicketManagement
            WHERE TicketID = @TicketID
            ORDER BY UID DESC;

            /* 6b. Insert NotificationManagement */
            INSERT INTO NotificationManagement
            (
                NotificationDesc,
                TimeStamp,
                RaiseBy,
                Category,
                LineID,
                StationID,
                Role,
                Status
            )
            VALUES
            (
                @Reason,
                GETDATE(),
                @UserID,
                @ActionBy,
                @LineID,
                @StationID,
                'Supervisor',      
                1
            );
            
            SET @NotificationID = SCOPE_IDENTITY();


            /* =====================================================
               7. Return Created Tracking Entry
               ===================================================== */

            SELECT TOP 1
                UID,
                TicketID,
                TimeStamp,
                LineID,
                StationID,
                ActivityID,
                PartID,
                EquipmentID,
                BreakdownID,
                EngineNo,
                RaiseBy,
                Reason,
                ActionBy,
                Remark,
                TrackingSeqNo,
                ExpectedClosure,
                TicketStatus
            FROM TicketManagement
            WHERE TicketID = @TicketID
              AND TrackingSeqNo = @TrackingSeqNo
            ORDER BY UID DESC;

            /* 7b. Return the created notification */
            SELECT
                NotificationID,
                NotificationDesc,
                TimeStamp,
                RaiseBy,
                Category,
                LineID,
                StationID,
                Role,
                Status
            FROM NotificationManagement
            WHERE NotificationID = @NotificationID;


            COMMIT TRANSACTION;

        END TRY

        BEGIN CATCH

            IF @@TRANCOUNT > 0
                ROLLBACK TRANSACTION;

            THROW;

        END CATCH;
    `);

    return {
        ticket: result.recordset[0],
        notification: result.recordsets[1][0]
    };
};

const closeTicket = async ({
    ticketId,
    userId,
    remark,
    actionBy
}) => {

    const request = new sql.Request();

    request.input("TicketID", sql.Int, Number(ticketId));
    request.input("UserID", sql.NVarChar(50), userId);
    request.input("Remark", sql.NVarChar(sql.MAX), remark ?? null);
    request.input("ActionBy", sql.NVarChar(50), actionBy);

    const result = await request.query(`
        SET NOCOUNT ON;

        BEGIN TRY

            BEGIN TRANSACTION;

            DECLARE @DepartmentID INT;
            DECLARE @DepartmentName NVARCHAR(100);
            DECLARE @TrackingSeqNo INT;

            /* =====================================================
               1. Check Ticket Exists
               ===================================================== */

            IF NOT EXISTS
            (
                SELECT 1
                FROM TicketManagement
                WHERE TicketID = @TicketID
            )
            BEGIN
                THROW 50001, 'TicketID not found', 1;
            END;


            /* =====================================================
               2. Check Ticket is Open
               ===================================================== */

            IF NOT EXISTS
            (
                SELECT 1
                FROM TicketManagement
                WHERE TicketID = @TicketID
                  AND TicketStatus = 1
            )
            BEGIN
                THROW 50002, 'Ticket is already closed', 1;
            END;


            /* =====================================================
               3. Get User Department
               ===================================================== */

            SELECT TOP 1
                @DepartmentID = U.DepartmentID
            FROM Config_User U
            WHERE U.UserID = @UserID;


            IF @DepartmentID IS NULL
            BEGIN
                THROW 50003, 'User not found or DepartmentID not configured', 1;
            END;


            /* =====================================================
               4. Get Department Name
               ===================================================== */

            SELECT TOP 1
                @DepartmentName = D.DepartmentName
            FROM Config_Department D
            WHERE D.DepartmentID = @DepartmentID;


            IF @DepartmentName IS NULL
            BEGIN
                THROW 50004, 'Department not found for UserID', 1;
            END;


            /* =====================================================
               5. Get Next Tracking Sequence
               ===================================================== */

            SELECT
                @TrackingSeqNo = ISNULL(MAX(TrackingSeqNo), 0) + 1
            FROM TicketManagement WITH (UPDLOCK, HOLDLOCK)
            WHERE TicketID = @TicketID;


            /* =====================================================
               6. Insert New Closed Tracking Entry
               ===================================================== */

            INSERT INTO TicketManagement
            (
                TicketID,
                TimeStamp,
                LineID,
                StationID,
                ActivityID,
                PartID,
                EquipmentID,
                BreakdownID,
                EngineNo,
                RaiseBy,
                Reason,
                ActionBy,
                Remark,
                TrackingSeqNo,
                ExpectedClosure,
                TicketStatus,
                UpdatedBy
            )
            SELECT TOP 1
                TicketID,
                GETDATE(),
                LineID,
                StationID,
                ActivityID,
                PartID,
                EquipmentID,
                BreakdownID,
                EngineNo,
                @DepartmentName,
                Reason,
                @ActionBy,
                @Remark,
                @TrackingSeqNo,
                ExpectedClosure,
                2,
                @UserID
            FROM TicketManagement
            WHERE TicketID = @TicketID
            ORDER BY UID DESC;


            /* =====================================================
               6.1. Close ALL Entries for TicketID
               ===================================================== */

            UPDATE TicketManagement
            SET
                TicketStatus = 2
            WHERE TicketID = @TicketID;


            /* =====================================================
               7. Return Newly Created Closed Entry
               ===================================================== */

            SELECT TOP 1
                UID,
                TicketID,
                TimeStamp,
                LineID,
                StationID,
                ActivityID,
                PartID,
                EquipmentID,
                BreakdownID,
                EngineNo,
                RaiseBy,
                Reason,
                ActionBy,
                Remark,
                TrackingSeqNo,
                ExpectedClosure,
                TicketStatus
            FROM TicketManagement
            WHERE TicketID = @TicketID
              AND TrackingSeqNo = @TrackingSeqNo
            ORDER BY UID DESC;


            COMMIT TRANSACTION;

        END TRY

        BEGIN CATCH

            IF @@TRANCOUNT > 0
                ROLLBACK TRANSACTION;

            THROW;

        END CATCH;
    `);

    return {
        ticket: result.recordset[0]
    };
};

const getInspectionPoint = async () => {

    const request = new sql.Request();

    const result = await request.query(`
        SELECT
            UID,
            InspectionPointID,
            InspectionStationID,
            ModelFamilyID,
            ModelID,
            SKUID,
            InspectionPointName,
            InspectionPointDes,
            InspectionPointType,
            InspectionPointAction
        FROM Config_Inspection_Point
    `);

    return result.recordset;
};

const getInspectionDefects = async (inspectionPointId) => {

    const request = new sql.Request();

    request.input(
        "InspectionPointID",
        sql.Int,
        inspectionPointId
    );

    const result = await request.query(`
        SELECT
            UID,
            DefectID,
            InspectionPointID,
            DefectName,
            QAlertStation
        FROM Config_Inspection_Defect
        WHERE InspectionPointID = @InspectionPointID
        ORDER BY DefectName
    `);

    return result.recordset;
};

const confirmEngineInspection = async ({
    ticketId,
    auditGroup,
    holdType,
    partId,
    planId,
    forwardQty,
    backwordQty, 
    inspectionDetails,
    userId
}) => {

    const request = new sql.Request();


    request.input(
        "TicketID",
        sql.Int,
        ticketId
    );

    request.input(
        "AuditGroup",
        sql.Int,
        auditGroup
    );

    request.input(
        "HoldType",
        sql.Int,
        holdType
    );

    request.input(
        "PartID",
        sql.NVarChar(20),
        partId
    );

    request.input(
        "PlanID",
        sql.Int,
        planId
    );

    request.input(
        "ForwardQty",
        sql.Int,
        forwardQty
    );

    request.input(
        "BackwordQty",
        sql.Int,
        backwordQty
    );

    request.input(
        "UserID",
        sql.NVarChar(50),
        userId
    );


    /*
     * Convert inspectionDetails array
     * into JSON for SQL Server.
     */
    request.input(
        "InspectionDetails",
        sql.NVarChar(sql.MAX),
        JSON.stringify(inspectionDetails)
    );


    const result = await request.query(`

        SET NOCOUNT ON;


        BEGIN TRY

            BEGIN TRANSACTION;


            /* =========================================================
               VARIABLES
               ========================================================= */

            DECLARE @EngineNo NVARCHAR(14);
            DECLARE @SelectedPlanID INT;
            DECLARE @SelectedLineID INT;
            DECLARE @SelectedSKUID INT;
            DECLARE @PartBatchID NVARCHAR(20);


            /* =========================================================
               1. GET ENGINE NO FROM TICKET
               ========================================================= */

            SELECT TOP 1
                @EngineNo = EngineNo
            FROM TicketManagement
            WHERE TicketID = @TicketID
              AND EngineNo IS NOT NULL
            ORDER BY UID DESC;


            IF @EngineNo IS NULL
            BEGIN

                THROW 50001,
                    'Engine number not found against TicketID',
                    1;

            END;


            /* =========================================================
               2. GET SELECTED ENGINE INFORMATION
               ========================================================= */

            SELECT TOP 1
                @SelectedPlanID = PlanID,
                @SelectedLineID = LineID,
                @SelectedSKUID = SKUID
            FROM Prod_Engine_WIP
            WHERE EngineNo = @EngineNo;


            IF @SelectedPlanID IS NULL
            BEGIN

                SELECT TOP 1
                    @SelectedPlanID = PlanID,
                    @SelectedLineID = LineID,
                    @SelectedSKUID = SKUID
                FROM Prod_Engine_WIPHistory
                WHERE EngineNo = @EngineNo;

            END;


            IF @SelectedPlanID IS NULL
            BEGIN

                THROW 50002,
                    'Engine not found in Prod_Engine_WIP or Prod_Engine_WIPHistory',
                    1;

            END;


            /* =========================================================
               3. GET BATCH ID FOR BATCH HOLD
               ========================================================= */

            IF @HoldType = 2
            BEGIN

                SELECT TOP 1
                    @PartBatchID = BatchID
                FROM Prod_Engine_Part_Geneology
                WHERE EngineNo = @EngineNo
                  AND PartID = @PartID
                ORDER BY UID DESC;


                IF @PartBatchID IS NULL
                BEGIN

                    THROW 50003,
                        'BatchID not found for selected EngineNo and PartID',
                        1;

                END;

            END;


            /* =========================================================
               4. INSERT PROD_ENGINEHOLD
               ========================================================= */

            INSERT INTO Prod_EngineHold
            (
                TicketID,
                AuditGroup,
                HoldType,
                PartID,
                PartBatchID,
                PlanID,
                ForwardQty,
                BackwordQty,
                OkQty,
                RejectedQty,
                Status
            )
            VALUES
            (
                @TicketID,
                @AuditGroup,
                @HoldType,
                @PartID,

                CASE
                    WHEN @HoldType = 2
                        THEN @PartBatchID
                    ELSE @PartID
                END,

                CASE
                    WHEN @HoldType = 3
                        THEN @PlanID
                    ELSE @SelectedPlanID
                END,

                @ForwardQty,
                @BackwordQty,
                0,
                0,
                2
            );


            DECLARE @EngineHoldUID INT;

            SET @EngineHoldUID = SCOPE_IDENTITY();


            /* =========================================================
               5. CREATE INSPECTION DETAILS TABLE
               ========================================================= */

            DECLARE @InspectionDetailsTable TABLE
            (
                InspectionPointID INT,
                InspectionDefectID INT,
                Remarks NVARCHAR(MAX)
            );


            INSERT INTO @InspectionDetailsTable
            (
                InspectionPointID,
                InspectionDefectID,
                Remarks
            )
            SELECT
                InspectionPointID,
                InspectionDefectID,
                Remarks
            FROM OPENJSON(@InspectionDetails)
            WITH
            (
                InspectionPointID INT
                    '$.inspectionPointId',

                InspectionDefectID INT
                    '$.inspectionDefectId',

                Remarks NVARCHAR(MAX)
                    '$.remarks'
            );


            /* =========================================================
               6. VALIDATE INSPECTION DETAILS
               ========================================================= */

            IF NOT EXISTS
            (
                SELECT 1
                FROM @InspectionDetailsTable
            )
            BEGIN

                THROW 50004,
                    'At least one inspection detail is required',
                    1;

            END;


            /* =========================================================
               7. TEMP TABLE FOR AFFECTED ENGINES
               ========================================================= */

            CREATE TABLE #AffectedEngines
            (
                EngineNo NVARCHAR(14) PRIMARY KEY,
                TargetStatus INT
            );


            /* =========================================================
               8. HOLD TYPE = 1
            
               ENGINE HOLD
            
               Selected engine = 14
               Forward/Backward = 16
            
               VALIDATION:
               If requested ForwardQty or BackwordQty is not
               completely available, reject the complete request.
               ========================================================= */
            
            IF @HoldType = 1
            BEGIN
            
                DECLARE @AvailableForwardQty INT;
                DECLARE @AvailableBackwordQty INT;
            
            
                /* =====================================================
                   8.1 CHECK AVAILABLE FORWARD ENGINES
                   ===================================================== */
            
                SELECT
                    @AvailableForwardQty = COUNT(*)
                FROM
                (
                    SELECT
                        EngineNo,
                        StartTime
                    FROM Prod_Engine_WIP
                    WHERE PlanID = @SelectedPlanID
                      AND LineID = @SelectedLineID
                      AND EngineNo <> @EngineNo
            
                    UNION ALL
            
                    SELECT
                        EngineNo,
                        StartTime
                    FROM Prod_Engine_WIPHistory
                    WHERE PlanID = @SelectedPlanID
                      AND LineID = @SelectedLineID
                      AND EngineNo <> @EngineNo
            
                ) E
                WHERE E.StartTime >
                (
                    SELECT TOP 1
                        StartTime
                    FROM
                    (
                        SELECT
                            StartTime
                        FROM Prod_Engine_WIP
                        WHERE EngineNo = @EngineNo
            
                        UNION ALL
            
                        SELECT
                            StartTime
                        FROM Prod_Engine_WIPHistory
                        WHERE EngineNo = @EngineNo
                    ) S
                    ORDER BY StartTime
                );
            
            
                /* =====================================================
                   8.2 CHECK AVAILABLE BACKWARD ENGINES
                   ===================================================== */
            
                SELECT
                    @AvailableBackwordQty = COUNT(*)
                FROM
                (
                    SELECT
                        EngineNo,
                        StartTime
                    FROM Prod_Engine_WIP
                    WHERE PlanID = @SelectedPlanID
                      AND LineID = @SelectedLineID
                      AND EngineNo <> @EngineNo
            
                    UNION ALL
            
                    SELECT
                        EngineNo,
                        StartTime
                    FROM Prod_Engine_WIPHistory
                    WHERE PlanID = @SelectedPlanID
                      AND LineID = @SelectedLineID
                      AND EngineNo <> @EngineNo
            
                ) E
                WHERE E.StartTime <
                (
                    SELECT TOP 1
                        StartTime
                    FROM
                    (
                        SELECT
                            StartTime
                        FROM Prod_Engine_WIP
                        WHERE EngineNo = @EngineNo
            
                        UNION ALL
            
                        SELECT
                            StartTime
                        FROM Prod_Engine_WIPHistory
                        WHERE EngineNo = @EngineNo
                    ) S
                    ORDER BY StartTime DESC
                );
            
            
                /* =====================================================
                   8.3 VALIDATE FORWARD QUANTITY
                   ===================================================== */
            
                IF @AvailableForwardQty < @ForwardQty
                BEGIN
            
                    THROW 50005,
                        'Requested forward engine quantity is not available',
                        1;
            
                END;
            
            
                /* =====================================================
                   8.4 VALIDATE BACKWARD QUANTITY
                   ===================================================== */
            
                IF @AvailableBackwordQty < @BackwordQty
                BEGIN
            
                    THROW 50006,
                        'Requested backward engine quantity is not available',
                        1;
            
                END;
            
            
                /* =====================================================
                   8.5 ADD SELECTED ENGINE
                   ===================================================== */
            
                INSERT INTO #AffectedEngines
                (
                    EngineNo,
                    TargetStatus
                )
                VALUES
                (
                    @EngineNo,
                    14
                );
            
            
                /* =====================================================
                   8.6 ADD FORWARD ENGINES
                   ===================================================== */
            
                INSERT INTO #AffectedEngines
                (
                    EngineNo,
                    TargetStatus
                )
                SELECT TOP (@ForwardQty)
                    E.EngineNo,
                    16
                FROM
                (
                    SELECT
                        EngineNo,
                        StartTime
                    FROM Prod_Engine_WIP
                    WHERE PlanID = @SelectedPlanID
                      AND LineID = @SelectedLineID
                      AND EngineNo <> @EngineNo
            
                    UNION ALL
            
                    SELECT
                        EngineNo,
                        StartTime
                    FROM Prod_Engine_WIPHistory
                    WHERE PlanID = @SelectedPlanID
                      AND LineID = @SelectedLineID
                      AND EngineNo <> @EngineNo
            
                ) E
                WHERE E.StartTime >
                (
                    SELECT TOP 1
                        StartTime
                    FROM
                    (
                        SELECT
                            StartTime
                        FROM Prod_Engine_WIP
                        WHERE EngineNo = @EngineNo
            
                        UNION ALL
            
                        SELECT
                            StartTime
                        FROM Prod_Engine_WIPHistory
                        WHERE EngineNo = @EngineNo
                    ) S
                    ORDER BY StartTime
                )
                ORDER BY
                    E.StartTime ASC;
            
            
                /* =====================================================
                   8.7 ADD BACKWARD ENGINES
                   ===================================================== */
            
                INSERT INTO #AffectedEngines
                (
                    EngineNo,
                    TargetStatus
                )
                SELECT TOP (@BackwordQty)
                    E.EngineNo,
                    16
                FROM
                (
                    SELECT
                        EngineNo,
                        StartTime
                    FROM Prod_Engine_WIP
                    WHERE PlanID = @SelectedPlanID
                      AND LineID = @SelectedLineID
                      AND EngineNo <> @EngineNo
            
                    UNION ALL
            
                    SELECT
                        EngineNo,
                        StartTime
                    FROM Prod_Engine_WIPHistory
                    WHERE PlanID = @SelectedPlanID
                      AND LineID = @SelectedLineID
                      AND EngineNo <> @EngineNo
            
                ) E
                WHERE E.StartTime <
                (
                    SELECT TOP 1
                        StartTime
                    FROM
                    (
                        SELECT
                            StartTime
                        FROM Prod_Engine_WIP
                        WHERE EngineNo = @EngineNo
            
                        UNION ALL
            
                        SELECT
                            StartTime
                        FROM Prod_Engine_WIPHistory
                        WHERE EngineNo = @EngineNo
                    ) S
                    ORDER BY StartTime DESC
                )
                AND NOT EXISTS
                (
                    SELECT 1
                    FROM #AffectedEngines A
                    WHERE A.EngineNo = E.EngineNo
                )
                ORDER BY
                    E.StartTime DESC;
            
            END;


            /* =========================================================
               9. HOLD TYPE = 2
               
               BATCH HOLD
               ========================================================= */

            ELSE IF @HoldType = 2
            BEGIN

                INSERT INTO #AffectedEngines
                (
                    EngineNo,
                    TargetStatus
                )
                SELECT DISTINCT
                    G.EngineNo,

                    CASE
                        WHEN G.EngineNo = @EngineNo
                            THEN 14
                        ELSE 16
                    END

                FROM Prod_Engine_Part_Geneology G
                WHERE G.PartID = @PartID
                  AND G.BatchID = @PartBatchID
                  AND G.EngineNo IS NOT NULL;


            END;


            /* =========================================================
               10. HOLD TYPE = 3
               
               PLAN HOLD
               ========================================================= */

            ELSE IF @HoldType = 3
            BEGIN

                INSERT INTO #AffectedEngines
                (
                    EngineNo,
                    TargetStatus
                )
                SELECT DISTINCT
                    E.EngineNo,

                    CASE
                        WHEN E.EngineNo = @EngineNo
                            THEN 14
                        ELSE 16
                    END

                FROM
                (
                    SELECT EngineNo
                    FROM Prod_Engine_WIP
                    WHERE PlanID = @PlanID

                    UNION ALL

                    SELECT EngineNo
                    FROM Prod_Engine_WIPHistory
                    WHERE PlanID = @PlanID

                ) E

                WHERE E.EngineNo IS NOT NULL;

            END;


            /* =========================================================
               11. ENSURE SELECTED ENGINE EXISTS
               ========================================================= */

            IF NOT EXISTS
            (
                SELECT 1
                FROM #AffectedEngines
                WHERE EngineNo = @EngineNo
            )
            BEGIN

                INSERT INTO #AffectedEngines
                (
                    EngineNo,
                    TargetStatus
                )
                VALUES
                (
                    @EngineNo,
                    14
                );

            END;


            /* =========================================================
               12. MOVE HISTORY ENGINES INTO WIP
               ========================================================= */

            INSERT INTO Prod_Engine_WIP
            (
                VREngineNo,
                EngineNo,
                PlanID,
                SKUID,
                LineID,
                KITID,
                StartTime,
                EndTime,
                Status,
                NotOkStation,
                ReEntryStation,
                SAMarrigeStatus
            )
            SELECT
                H.VREngineNo,
                H.EngineNo,
                H.PlanID,
                H.SKUID,
                H.LineID,
                H.KITID,
                H.StartTime,
                H.EndTime,
                A.TargetStatus,
                H.NotOkStation,
                H.ReEntryStation,
                H.SAMarrigeStatus

            FROM Prod_Engine_WIPHistory H

            INNER JOIN #AffectedEngines A
                ON H.EngineNo = A.EngineNo

            WHERE NOT EXISTS
            (
                SELECT 1
                FROM Prod_Engine_WIP W
                WHERE W.VREngineNo = H.VREngineNo
            );


            /* =========================================================
               13. DELETE MOVED HISTORY RECORDS
               ========================================================= */

            DELETE H

            FROM Prod_Engine_WIPHistory H

            INNER JOIN #AffectedEngines A
                ON H.EngineNo = A.EngineNo

            INNER JOIN Prod_Engine_WIP W
                ON W.VREngineNo = H.VREngineNo;


            /* =========================================================
               14. UPDATE WIP STATUS
               ========================================================= */

            UPDATE W

            SET
                W.Status = A.TargetStatus

            FROM Prod_Engine_WIP W

            INNER JOIN #AffectedEngines A
                ON W.EngineNo = A.EngineNo;


            /* =========================================================
               15. INSERT DEFECT LOG
               
               CROSS JOIN:
               
               Affected Engines
                       X
               Inspection Details
               
               Example:
               
               4 Engines
               3 Defects
               
               = 12 Defect Logs
               ========================================================= */

            INSERT INTO Prod_Defect_Log
            (
                TicketID,
                TimeStamp,
                InspectionRefID,
                DefectRefID,
                EngineNo,
                Remark,
                EngineStatus,
                DefectStatus,
                UpdatedBy,
                LastUpdatedTime,
                QAlert
            )

            SELECT
                @TicketID,
                GETDATE(),

                I.InspectionPointID,
                I.InspectionDefectID,

                A.EngineNo,

                I.Remarks,

                A.TargetStatus,

                2,

                @UserID,

                GETDATE(),

                2

            FROM #AffectedEngines A

            CROSS JOIN @InspectionDetailsTable I;


            /* =========================================================
               16. RETURN HOLD DATA
               ========================================================= */

            SELECT
                UID,
                TicketID,
                AuditGroup,
                HoldType,
                PartID,
                PartBatchID,
                PlanID,
                ForwardQty,
                BackwordQty,
                OkQty,
                RejectedQty,
                Status

            FROM Prod_EngineHold

            WHERE UID = @EngineHoldUID;


            /* =========================================================
               17. RETURN AFFECTED ENGINES
               ========================================================= */

            SELECT
                A.EngineNo,
                A.TargetStatus AS EngineStatus,
                W.VREngineNo,
                W.PlanID,
                W.SKUID,
                W.LineID

            FROM #AffectedEngines A

            INNER JOIN Prod_Engine_WIP W
                ON W.EngineNo = A.EngineNo

            ORDER BY
                CASE
                    WHEN A.EngineNo = @EngineNo
                        THEN 0
                    ELSE 1
                END,
                W.StartTime;


            /* =========================================================
               18. RETURN DEFECT LOGS CREATED
               ========================================================= */

            SELECT
                DefectLogID,
                TicketID,
                InspectionRefID,
                DefectRefID,
                EngineNo,
                Remark,
                EngineStatus,
                DefectStatus,
                UpdatedBy,
                LastUpdatedTime,
                QAlert

            FROM Prod_Defect_Log

            WHERE TicketID = @TicketID

              AND LastUpdatedTime >=
                    DATEADD(SECOND, -5, GETDATE())

            ORDER BY
                DefectLogID;


            COMMIT TRANSACTION;


        END TRY


        BEGIN CATCH

            IF @@TRANCOUNT > 0
                ROLLBACK TRANSACTION;

            THROW;

        END CATCH;

    `);


    return {

        hold: result.recordsets[0],

        engines: result.recordsets[1],

        defectLogs: result.recordsets[2]

    };

};

const getReworkTakeInEngines = async () => {

    const request = new sql.Request();

    const result = await request.query(`
        SELECT
            VREngineNo,
            EngineNo,
            PlanID,
            SKUID,
            LineID,
            Status,
            NotOkStation,
            SAMarrigeStatus
        FROM Prod_Engine_WIP
        WHERE Status IN (13, 15, 17, 20, 22, 25, 27)
        ORDER BY
            EndTime DESC,
            StartTime DESC
    `);

    return result.recordset;
};

const getEngineTakeInDetails = async (engineNo, vrEngineNo) => {

    const request = new sql.Request();

    request.input(
        "EngineNo",
        sql.NVarChar(14),
        engineNo || null
    );

    request.input(
        "VREngineNo",
        sql.NVarChar(10),
        vrEngineNo || null
    );

    const result = await request.query(`
    SELECT
        PEW.VREngineNo,
        PEW.EngineNo,
    
        PEW.LineID,
        CL.LineName,
    
        PEW.ReEntryStation,
        RS.StationName AS ReEntryStationName,
    
        PEW.NotOkStation,
        NS.StationName AS NotOkStationName,
    
        PEW.Status,
        PEW.StartTime,
        PEW.EndTime,
        PEW.PlanID,
        PEW.SKUID,
        PEW.KITID,
        PEW.SAMarrigeStatus
    
    FROM Prod_Engine_WIP PEW
    
    LEFT JOIN Config_Station RS
        ON RS.StationID = PEW.ReEntryStation
    
    LEFT JOIN Config_Station NS
        ON NS.StationID = PEW.NotOkStation
    
    INNER JOIN Config_Line CL
        ON CL.LineID = PEW.LineID
    
    WHERE
        (@EngineNo IS NOT NULL AND PEW.EngineNo = @EngineNo)
        OR
        (@VREngineNo IS NOT NULL AND PEW.VREngineNo = @VREngineNo);
    `);

    return result.recordset;
};

const engineTakeIn = async (
    engineNo,
    takeINStation
) => {

    const request = new sql.Request();

    request.input(
        "EngineNo",
        sql.NVarChar(14),
        engineNo
    );

    request.input(
        "TakeINStation",
        sql.Int,
        takeINStation
    );

    const result = await request.query(`
        UPDATE Prod_Engine_WIP
        SET
            ReEntryStation = @TakeINStation,
            Status = 8
        WHERE EngineNo = @EngineNo
    `);

    return result.recordsets[1];
};

const getNonMesControlledMaterials = async (
    stationId,
    lineId
) => {

    const request = new sql.Request();

    request.input(
        "StationID",
        sql.Int,
        stationId
    );

    request.input(
        "LineID",
        sql.Int,
        lineId
    );

    const result = await request.query(`
        SELECT
            PP.PlanID,
            PP.LineID,
            BOM.StationID,
            BOM.PartID,
            BOM.PartDesc AS PartName
        FROM Prod_Plan PP
        INNER JOIN Config_BOM BOM
            ON PP.SKUID = BOM.SKUID
        WHERE PP.Status IN (2, 3)
          AND PP.LineID = @LineID
          AND BOM.StationID = @StationID
          AND BOM.MesControlled = 2
        ORDER BY
            PP.PlanID,
            BOM.PartID
    `);

    return result.recordset;
};

const createMaterialRequest = async (
    partId,
    stationId,
    lineId,
    planId
) => {

    const request = new sql.Request();

    request.input(
        "PartID",
        sql.NVarChar(20),
        partId
    );

    request.input(
        "StationID",
        sql.Int,
        stationId
    );

    request.input(
        "LineID",
        sql.Int,
        lineId
    );

    request.input(
        "PlanID",
        sql.Int,
        planId
    );

    const result = await request.query(`

        BEGIN TRANSACTION;

        BEGIN TRY

            /*
               Check if request already exists
            */
            IF EXISTS (
                SELECT 1
                FROM Material_Running_Plan
                WHERE PlanID = @PlanID
                  AND PartID = @PartID
                  AND MesControlled = 2
            )
            BEGIN

                SELECT
                    UID,
                    PlanID,
                    PartID,
                    TotalRequiredQty,
                    RequiredQty,
                    ToBeIssuedQty,
                    DeliveredQty,
                    ConsumedQty,
                    MesControlled,
                    Status
                FROM Material_Running_Plan
                WHERE PlanID = @PlanID
                  AND PartID = @PartID
                  AND MesControlled = 2;

            END
            ELSE
            BEGIN

                INSERT INTO Material_Running_Plan
                (
                    PlanID,
                    PartID,
                    TotalRequiredQty,
                    RequiredQty,
                    ToBeIssuedQty,
                    DeliveredQty,
                    ConsumedQty,
                    MesControlled,
                    Status
                )
                VALUES
                (
                    @PlanID,
                    @PartID,
                    0,
                    0,
                    0,
                    0,
                    0,
                    2,
                    1
                );


                SELECT
                    UID,
                    PlanID,
                    PartID,
                    TotalRequiredQty,
                    RequiredQty,
                    ToBeIssuedQty,
                    DeliveredQty,
                    ConsumedQty,
                    MesControlled,
                    Status
                FROM Material_Running_Plan
                WHERE UID = SCOPE_IDENTITY();

            END;


            COMMIT TRANSACTION;

        END TRY

        BEGIN CATCH

            IF @@TRANCOUNT > 0
                ROLLBACK TRANSACTION;

            THROW;

        END CATCH;
    `);

    return result.recordset;
};

const getProductionDateAndShift = async (lineId) => {

    const request = new sql.Request();
    request.input("LineID", sql.Int, lineId);

    const result = await request.query(`
        SELECT
            MAX(CASE WHEN ParameterName = 'ProdDate' THEN ParameterValue END) AS ProdDate,
            MAX(CASE WHEN ParameterName = 'ProdShift' THEN ParameterValue END) AS ProdShift
        FROM dbo.ApplicationSetting
        WHERE LineID = @LineID
          AND ParameterName IN ('ProdDate', 'ProdShift')
    `);

    const settings = result.recordset[0];

    if (!settings?.ProdDate || !settings?.ProdShift) {
        throw new Error(`ProdDate or ProdShift setting not found for LineID ${lineId}`);
    }

    return settings;
};

const getProductionCallLogs = async () => {

    const result = await new sql.Request().query(`
        SELECT
            RowId,
            ProdDate,
            ProdShift,
            LineID,
            StationID,
            StartTime,
            AckTime,
            EndTime,
            CallStatus
        FROM Prod_Call_Log
        WHERE CallStatus IN (1, 2)
        ORDER BY
            StartTime DESC
    `);

    return result.recordset;
};

const getUnassignedDowntime = async () => {

    const result = await new sql.Request().query(`
               SELECT
            d.DowntimeID,
            d.[TimeStamp],
            d.SubAsslyLineID,
            d.StationID,
            st.StationName,
            d.ProdDate,
            d.ProdShift,
            d.StartTime,
            d.EndTime,
            d.CurrentDT,
            d.TotalDT,
            d.LossID,
            l.LossName,
            d.SubLossID,
            sl.SubLossName,
            d.[4MLossID],
            d.UserID,
            d.Reason,
            d.LastUpdatedTime
        FROM dbo.Perf_Downtime d
        LEFT JOIN dbo.Config_Station st
            ON d.StationID = st.StationID
        LEFT JOIN dbo.Config_LossCategory l
            ON d.LossID = l.LossID
        LEFT JOIN dbo.Config_SubLossCategory sl
            ON d.SubLossID = sl.SubLossID
        WHERE
            (
                d.LossID IS NULL
                OR LTRIM(RTRIM(CONVERT(NVARCHAR(50), d.LossID))) = ''
            )
            AND (
                d.SubLossID IS NULL
                OR LTRIM(RTRIM(CONVERT(NVARCHAR(50), d.SubLossID))) = ''
            )
        ORDER BY d.DowntimeID DESC
            `);

    return result.recordset;
};

const updateDowntime = async ({
    downtimeId,
    lossId,
    subLossId,
    reason,
    lastUpdatedTime,
    userId
    }) => {
    
        const request = new sql.Request();
    
        request.input("DowntimeID", sql.Int, downtimeId);
        request.input("LossID", sql.Int, lossId);
        request.input("SubLossID", sql.Int, subLossId);
        request.input("Reason", sql.NVarChar(sql.MAX), reason);
        request.input("LastUpdatedTime", sql.DateTime, lastUpdatedTime);
        request.input("UserID", sql.Int, userId);
    
        const result = await request.query(`
            UPDATE dbo.Perf_Downtime
            SET
                LossID = @LossID,
                SubLossID = @SubLossID,
                Reason = @Reason,
                LastUpdatedTime = @LastUpdatedTime,
                UserID = @UserID
            OUTPUT
                INSERTED.DowntimeID,
                INSERTED.[TimeStamp],
                INSERTED.SubAsslyLineID,
                INSERTED.StationID,
                INSERTED.ProdDate,
                INSERTED.ProdShift,
                INSERTED.StartTime,
                INSERTED.EndTime,
                INSERTED.CurrentDT,
                INSERTED.TotalDT,
                INSERTED.LossID,
                INSERTED.SubLossID,
                INSERTED.[4MLossID],
                INSERTED.UserID,
                INSERTED.Reason,
                INSERTED.LastUpdatedTime
            WHERE DowntimeID = @DowntimeID
        `);
    
        return result.recordset[0] || null;
};

const acknowledgeProductionCall = async (
    rowId,
    lineId,
    stationId
) => {

    const request = new sql.Request();

    request.input(
        "RowId",
        sql.Int,
        rowId
    );

    request.input(
        "LineID",
        sql.Int,
        lineId
    );

    request.input(
        "StationID",
        sql.Int,
        stationId
    );

    const result = await request.query(`

        UPDATE Prod_Call_Log
        SET
            AckTime = GETDATE(),
            CallStatus = 2
        WHERE RowId = @RowId
          AND LineID = @LineID
          AND StationID = @StationID
          AND CallStatus = 1;

        IF @@ROWCOUNT = 0
        BEGIN
            THROW 50001,
                'Production call not found or already acknowledged',
                1;
        END;

        SELECT
            RowId,
            ProdDate,
            ProdShift,
            LineID,
            StationID,
            StartTime,
            AckTime,
            EndTime,
            CallStatus
        FROM Prod_Call_Log
        WHERE RowId = @RowId;
    `);

    return result.recordset;
};

const closeProductionCall = async (
    rowId,
    lineId,
    stationId
) => {

    const request = new sql.Request();

    request.input(
        "RowId",
        sql.Int,
        rowId
    );

    request.input(
        "LineID",
        sql.Int,
        lineId
    );

    request.input(
        "StationID",
        sql.Int,
        stationId
    );

    const result = await request.query(`

        UPDATE Prod_Call_Log
        SET
            EndTime = GETDATE(),
            CallStatus = 3
        WHERE RowId = @RowId
          AND LineID = @LineID
          AND StationID = @StationID
          AND CallStatus = 2;

        IF @@ROWCOUNT = 0
        BEGIN
            THROW 50002,
                'Production call not found or not acknowledged',
                1;
        END;

        SELECT
            RowId,
            ProdDate,
            ProdShift,
            LineID,
            StationID,
            StartTime,
            AckTime,
            EndTime,
            CallStatus
        FROM Prod_Call_Log
        WHERE RowId = @RowId;
    `);

    return result.recordset;
};

const createBreakdown = async (payload) => {
    const transaction = new sql.Transaction();
    await transaction.begin();

    try {
        const request = new sql.Request(transaction);

        request.input("TicketID", sql.Int, payload.ticketId);
        request.input("BDType", sql.Int, payload.bdType);
        request.input("RefBreakdownID", sql.BigInt, payload.refBreakdownId ?? null);
        request.input("LineID", sql.Int, payload.lineId);
        request.input("StationID", sql.Int, payload.stationId);
        request.input("EquipmentID", sql.Int, payload.equipmentId);
        request.input("LossID", sql.Int, payload.lossCode ?? null);
        request.input("SubLossID", sql.Int, payload.subLossCode ?? null);
        request.input("Remark", sql.NVarChar(sql.MAX), payload.remark ?? null);
        request.input("UserID", sql.NVarChar(50), payload.userId);
        request.input("RaiseToDepartment", sql.NVarChar(50), payload.raiseToDepartment);
        request.input("RaiseToRole", sql.NVarChar(50), payload.raiseToRole);

        const result = await request.query(`
            SET NOCOUNT ON;
            SET XACT_ABORT ON;

            DECLARE @Now DATETIME = GETDATE();
            DECLARE @NewBreakdownID BIGINT;
            DECLARE @LossName NVARCHAR(200) = NULL;
            DECLARE @SubLossName NVARCHAR(200) = NULL;
            DECLARE @ProdShift NVARCHAR(10);
            DECLARE @RaiseByDepartment NVARCHAR(50);
            DECLARE @NewTotalBDCount INT;

            -- 1. ProdShift
            SELECT @ProdShift = ParameterValue
            FROM dbo.ApplicationSetting
            WHERE ParameterName = 'ProdShift'
              AND LineID = @LineID;

            IF @ProdShift IS NULL
                THROW 51010, 'ProdShift setting not found for this line.', 1;

            -- 2. Validations
            IF NOT EXISTS (SELECT 1 FROM dbo.Config_Line WHERE LineID = @LineID)
                THROW 51013, 'LineID does not exist.', 1;

            IF NOT EXISTS (SELECT 1 FROM dbo.Config_Station WHERE StationID = @StationID)
                THROW 51003, 'StationID does not exist.', 1;

            IF NOT EXISTS (
                SELECT 1 FROM dbo.Config_Equipment
                WHERE EquipmentID = @EquipmentID AND StationID = @StationID
            )
                THROW 51004, 'Equipment does not belong to the selected station.', 1;

            IF @RefBreakdownID IS NOT NULL
               AND NOT EXISTS (
                    SELECT 1 FROM dbo.Maint_BreakDown_Log
                    WHERE BreakdownID = @RefBreakdownID
               )
                THROW 51008, 'RefBreakdownID does not exist.', 1;

            -- 4. TicketID must be unique
            IF EXISTS (SELECT 1 FROM dbo.TicketManagement WHERE TicketID = @TicketID)
                THROW 51011, 'TicketID already exists.', 1;

            -- 5. Raiser's department
            SELECT @RaiseByDepartment = D.DepartmentName
            FROM dbo.Config_User U
            INNER JOIN dbo.Config_Department D
                ON D.DepartmentID = U.DepartmentID
            WHERE U.UserID = @UserID;

            IF @RaiseByDepartment IS NULL
                THROW 51012, 'User or user department not found.', 1;

            -- 6. TotalBDCount
            SELECT TOP 1 @NewTotalBDCount = ISNULL(TotalBDCount, 0) + 1
            FROM dbo.Maint_BreakDown_Log WITH (UPDLOCK, HOLDLOCK)
            ORDER BY BreakdownID DESC;

            SET @NewTotalBDCount = ISNULL(@NewTotalBDCount, 1);

            -- 7. Loss / SubLoss names (notification text)
            IF @LossID IS NOT NULL
                SELECT @LossName = LossName
                FROM dbo.Config_LossCategory
                WHERE LossID = @LossID;

            IF @SubLossID IS NOT NULL
                SELECT @SubLossName = SubLossName
                FROM dbo.Config_SubLossCategory
                WHERE SubLossID = @SubLossID;

            -- 8. Breakdown log (always unassigned -> status 1)
            INSERT INTO dbo.Maint_BreakDown_Log
            (
                BDTicketType, RefBreakdownID, StationID, EquipmentID,
                LossID, SubLossID, ProdDate, ProdShift,
                BDStartTime, BDMaintTicket, BDRemark, BDTicketOpenTime
                TotalBDTime, TotalBDCount,
                AssignedUserID, BDAssignOpenTime, BDStatus
            )
            VALUES
            (
                @BDType, @RefBreakdownID, @StationID, @EquipmentID,
                @LossID, @SubLossID,
                CAST(@Now AS DATE), @ProdShift,
                @Now, 2, @Remark, @Now,
                0, @NewTotalBDCount,
                NULL, NULL, 1
            );

            SET @NewBreakdownID = SCOPE_IDENTITY();

            -- 10. Ticket
            INSERT INTO dbo.TicketManagement
            (
                TicketID, TimeStamp, LineID, StationID,
                ActivityID, PartID, EquipmentID, BreakdownID, EngineNo,
                RaiseBy, Reason, ActionBy, Remark,
                TrackingSeqNo, ExpectedClosure, TicketStatus
            )
            VALUES
            (
                @TicketID, @Now, @LineID, @StationID,
                NULL, NULL, @EquipmentID, CAST(@NewBreakdownID AS INT), NULL,
                @RaiseByDepartment, 'Breakdown', @RaiseToDepartment, @Remark,
                1, NULL, 1
            );

            -- 11. Notification
            INSERT INTO dbo.NotificationManagement
            (NotificationDesc, TimeStamp, RaiseBy, LineID, StationID, Category, Role, Status)
            VALUES
            (
                CONCAT(
                    ISNULL(@LossName, ''), ' - ',
                    ISNULL(@SubLossName, ''), ' - Additional Remark - ',
                    ISNULL(@Remark, '')
                ),
                @Now, @UserID, @LineID, @StationID,
                @RaiseToDepartment, @RaiseToRole, 1
            );

            -- 12. Result
            SELECT
                @NewBreakdownID AS BreakdownID,
                @TicketID AS TicketID,
                1 AS BDStatus;
        `);

        await transaction.commit();
        return result.recordset[0];

    } catch (error) {
        try {
            await transaction.rollback();
        } catch (rollbackError) {
            console.error("Rollback failed:", rollbackError.message);
        }
        throw error;
    }
};

const updateTicket = async ({
    ticketId,
    lineId,
    stationId,
    activityId,
    partId,
    equipmentId,
    breakdownId,
    engineNo,
    userId,
    raiseBy,
    reasonId,
    remark,
    expectedClosure,
    actionBy,
    role
}) => {

    const request = new sql.Request();

    request.input("TicketID", sql.Int, ticketId);
    request.input("LineID", sql.Int, lineId);
    request.input("StationID", sql.Int, stationId);
    request.input("ActivityID", sql.Int, activityId ?? null);
    request.input("PartID", sql.NVarChar(20), partId ?? null);
    request.input("EquipmentID", sql.Int, equipmentId ?? null);
    request.input("BreakdownID", sql.Int, breakdownId ?? null);
    request.input("EngineNo", sql.NVarChar(14), engineNo ?? null);
    request.input("UserID", sql.NVarChar(50), userId);
    request.input("RaiseBy", sql.NVarChar(100), raiseBy);
    request.input("ReasonID", sql.Int, reasonId);
    request.input("Remark", sql.NVarChar(sql.MAX), remark ?? null);
    request.input("ExpectedClosure", sql.DateTime, expectedClosure ?? null);
    request.input("ActionBy", sql.NVarChar(50), actionBy);
    request.input("Role", sql.NVarChar(50), role);

    const result = await request.query(`
        SET NOCOUNT ON;
        SET XACT_ABORT ON;

        BEGIN TRY

            BEGIN TRANSACTION;

            DECLARE @NewTrackingSeqNo INT;
            DECLARE @ReasonName NVARCHAR(100);

            DECLARE @LastActionBy NVARCHAR(50);
            DECLARE @LastUpdatedBy NVARCHAR(50);
            DECLARE @FinalActionBy NVARCHAR(50);
            DECLARE @IsSameUser BIT = 0;

            DECLARE @NotificationID INT;

            /* 1. Get Reason Name */
            SELECT TOP 1
                @ReasonName = ReasonName
            FROM Config_TicketReason
            WHERE UID = @ReasonID;

            IF @ReasonName IS NULL
            BEGIN
                THROW 50003, 'Reason not found for ReasonID', 1;
            END;

           /* 4. Next TrackingSeqNo + last row's ActionBy / UpdatedBy */
            SELECT TOP 1
                @NewTrackingSeqNo = TrackingSeqNo + 1,
                @LastActionBy     = ActionBy,
                @LastUpdatedBy    = UpdatedBy
            FROM TicketManagement WITH (UPDLOCK, HOLDLOCK)
            WHERE TicketID = @TicketID
            ORDER BY TrackingSeqNo DESC;
            
            IF @NewTrackingSeqNo IS NULL
            BEGIN
                THROW 50004, 'Ticket not found for TicketID', 1;
            END;
            
            /* Same user as last entry? */
            IF @LastUpdatedBy = @UserID
                SET @IsSameUser = 1;
            
            SET @FinalActionBy =
                CASE
                    WHEN @IsSameUser = 1 THEN ISNULL(@LastActionBy, @ActionBy)
                    ELSE @ActionBy
                END;

            /* 5. Insert new TicketManagement row (same TicketID) */
            INSERT INTO TicketManagement
            (
                TicketID,
                TimeStamp,
                LineID,
                StationID,
                ActivityID,
                PartID,
                EquipmentID,
                BreakdownID,
                EngineNo,
                RaiseBy,
                Reason,
                ActionBy,
                Remark,
                TrackingSeqNo,
                ExpectedClosure,
                TicketStatus,
                UpdatedBy   
            )
            VALUES
            (
                @TicketID,
                GETDATE(),
                @LineID,
                @StationID,
                @ActivityID,
                @PartID,
                @EquipmentID,
                @BreakdownID,
                @EngineNo,
                @RaiseBy, 
                @ReasonName,
                @FinalActionBy,
                @Remark,
                @NewTrackingSeqNo,
                @ExpectedClosure,
                1,
                @UserID
            );

            /* 6. Insert NotificationManagement */
            INSERT INTO NotificationManagement
            (
                NotificationDesc,
                TimeStamp,
                RaiseBy,
                Category,
                LineID,
                StationID,
                Role,
                Status
            )
            VALUES
            (
                @ReasonName,
                GETDATE(),
                @UserID,
                CASE WHEN @IsSameUser = 1 THEN @FinalActionBy ELSE @RaiseBy END,
                @LineID,
                @StationID,
                @Role,
                1
            );

            SET @NotificationID = SCOPE_IDENTITY();

            /* 7. Return the new ticket row */
            SELECT
                UID,
                TicketID,
                TimeStamp,
                LineID,
                StationID,
                ActivityID,
                PartID,
                EquipmentID,
                BreakdownID,
                EngineNo,
                RaiseBy,
                Reason,
                ActionBy,
                Remark,
                TrackingSeqNo,
                ExpectedClosure,
                TicketStatus,
                UpdatedBy    
            FROM TicketManagement
            WHERE TicketID = @TicketID
              AND TrackingSeqNo = @NewTrackingSeqNo;

            /* 8. Return the created notification */
            SELECT
                NotificationID,
                NotificationDesc,
                TimeStamp,
                RaiseBy,
                Category,
                LineID,
                StationID,
                Role,
                Status
            FROM NotificationManagement
            WHERE NotificationID = @NotificationID;

            /* 9. Additional info */
            SELECT
                @TicketID AS TicketID,
                @NewTrackingSeqNo AS TrackingSeqNo,
                @RaiseBy AS RaiseBy,
                @ReasonID AS ReasonID,
                @ReasonName AS ReasonName,
                @FinalActionBy AS ActionBy,
                @IsSameUser AS IsSameUser

            COMMIT TRANSACTION;

        END TRY

        BEGIN CATCH

            IF @@TRANCOUNT > 0
                ROLLBACK TRANSACTION;

            THROW;

        END CATCH;
    `);

    return {
        ticket: result.recordsets[0][0],
        notification: result.recordsets[1][0],
        details: result.recordsets[2][0]
    };
};

module.exports = {
    getLatestTicketID,
    getTicketReasons,
    getTicketReasonRequiredFields,
    getDepartments,
    createTicketNotifySubmit,
    getOpenProductionTickets,
    getTicketDetails,
    openTicketNotify,
    closeTicket,
    getInspectionPoint,
    getInspectionDefects,
    confirmEngineInspection,
    getReworkTakeInEngines,
    getEngineTakeInDetails,
    engineTakeIn,
    getNonMesControlledMaterials,
    createMaterialRequest,
    getProductionDateAndShift,
    getProductionCallLogs,
    getUnassignedDowntime,
    updateDowntime,
    acknowledgeProductionCall,
    closeProductionCall,
    createBreakdown,
    updateTicket
};