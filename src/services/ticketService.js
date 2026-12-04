const ticketRepository = require("../repositories/ticketRepository");
const { sendMail } = require("../utils/mailService");

const escapeHtml = (text = "") =>
    String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

const formatDateTime = (date) =>
    date.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

const getStations = async () => {

    return await ticketRepository.getStations();

};

const getLines = async () => {

    return await ticketRepository.getLines();

};

const getReasons = async () => {

    return await ticketRepository.getReasons();

};

const getRoles = async () => {

    return await ticketRepository.getRoles();

};

const createTicket = async (data) => {

    return await ticketRepository.createTicket(data);

};

const getOpenMaterialTickets = async () => {

    return await ticketRepository.getOpenMaterialTickets();

};

const getOpenQualityTickets = async () => {

    return await ticketRepository.getOpenQualityTickets();

};

const getOpenMaintenanceTickets = async () => {

    return await ticketRepository.getOpenMaintenanceTickets();

};

const getOpenNotifications = async (userId) => {

    return await ticketRepository.getOpenNotifications(userId);

};

const closeNotifications = async (notificationIds) => {

    return await ticketRepository.closeNotifications(notificationIds);

};

const createIPQCHold = async (data) => {

    if (!data.uid) {
        throw new Error("UID is required");
    }

    return await ticketRepository.createIPQCHold(data);

};

const confirmIPQCHoldService = async ({ ticketId }) => {

    if (!ticketId) {
        throw new Error("TicketID is required");
    }

    const result = await ticketRepository.confirmIPQCHold({
        ticketId
    });

    return result;
};

const createFQCHold = async (data) => {

    if (!data.ticketId) {
        throw new Error("TicketID is required");
    }

    if (Number(data.holdType) === 2 && !data.partId) {
        throw new Error("PartID is required for Batch Hold");
    }

    if (Number(data.holdType) === 3 && !data.planId) {
        throw new Error("PlanID is required for Plan Hold");
    }

    if (![9, 10, 11, 12].includes(Number(data.documentId))) {
        throw new Error("DocumentID must be 9, 10, 11 or 12");
    }
    
    if (!data.uid) {
        throw new Error("UID is required");
    }

    return await ticketRepository.createFQCHold(data);
};

const escalateTicket = async (data) => {
    const { TicketID, Recipients, EscalationRemark, UserID } = data;

    // 1. Validate input
    if (!TicketID || !UserID || !Array.isArray(Recipients) || Recipients.length === 0) {
        throw new Error("TicketID, UserID and at least one recipient are required");
    }

    const recipientIds = [...new Set(Recipients)]; // remove duplicates

    // 2. Fetch ticket
    const ticket = await ticketRepository.getTicketInfo(TicketID);
    if (!ticket) {
        throw new Error(`Ticket #${TicketID} not found`);
    }

    // 3. Fetch escalating user + recipients
    const [escalator] = await ticketRepository.getUsersByIds([UserID]);
    if (!escalator) {
        throw new Error("Escalating user not found");
    }

    const recipients = await ticketRepository.getUsersByIds(recipientIds);

    const foundIds = recipients.map((u) => u.UserID);
    const missing = recipientIds.filter((id) => !foundIds.includes(id));
    if (missing.length > 0) {
        throw new Error(`Recipient user(s) not found: ${missing.join(", ")}`);
    }

    const noEmail = recipients.filter((u) => !u.EmailID);
    if (noEmail.length > 0) {
        throw new Error(
            `No email on file for: ${noEmail.map((u) => u.UserName).join(", ")}`
        );
    }

    // 4. Build and send mail. If this throws, nothing is saved.
    const escalatedAt = new Date();
    const ticketUrl = `${process.env.TICKET_URL_BASE}/${TicketID}`;

    const subject = `Ticket #${TicketID} - ${ticket.Reason}`;

    const body = `
        <p>Dear Sir/Madam,</p>
        <p>Ticket #${TicketID} has been escalated for your information.</p>
        <p>
            <b>Reason:</b> ${escapeHtml(ticket.Reason)}<br>
            <b>Escalated By:</b> ${escapeHtml(escalator.UserName)}<br>
            <b>Escalated At:</b> ${formatDateTime(escalatedAt)}<br>
            <b>Remark:</b> ${escapeHtml(EscalationRemark)}
        </p>
        <p>Please find the url for necessary action with the complete communication till now.<br>
        <a href="${ticketUrl}">${ticketUrl}</a></p>
        <p>Regards,<br>Ticket Management System</p>
    `;

    await sendMail({
        to: recipients.map((u) => u.EmailID),
        subject,
        body
    });

    // 5. Mail succeeded: save escalation rows + notification in one transaction
    await ticketRepository.saveEscalation({
        ticketId: TicketID,
        escalatedBy: UserID,
        escalatedByName: escalator.UserName,
        recipients,
        remark: EscalationRemark,
        escalatedAt,
        ticket
    });

    return {
        TicketID,
        EscalatedTo: recipients.map((u) => ({ UserID: u.UserID, UserName: u.UserName })),
        EscalatedAt: escalatedAt
    };
};

const getUserListForEscalation = async () => {

    return await ticketRepository.getUserListForEscalation();

};

module.exports = {
    getStations,
    getLines,
    getReasons,
    getRoles,
    createTicket,
    getOpenMaterialTickets,
    getOpenQualityTickets,
    getOpenMaintenanceTickets,
    getOpenNotifications,
    closeNotifications,
    createIPQCHold, 
    confirmIPQCHoldService,
    createFQCHold,
    escalateTicket,
    getUserListForEscalation
};