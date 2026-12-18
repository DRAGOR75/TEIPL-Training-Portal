import { google } from 'googleapis';
import { generateSecureToken } from '@/lib/security';
import { db } from '@/lib/prisma';

/**
 * Creates a Gmail API Client using OAuth2.
 * Uses REST API instead of SMTP for better reliability and bypassing port blocks.
 */
const clean = (val: string | undefined) => val ? val.replace(/^["']|["']$/g, '').trim() : undefined;

const getGmailClient = () => {
  const oAuth2Client = new google.auth.OAuth2(
    clean(process.env.GMAIL_CLIENT_ID),
    clean(process.env.GMAIL_CLIENT_SECRET),
    'https://developers.google.com/oauthplayground' // Redirect URL
  );

  oAuth2Client.setCredentials({
    refresh_token: clean(process.env.GMAIL_REFRESH_TOKEN),
  });

  return google.gmail({ version: 'v1', auth: oAuth2Client });
};

/**
 * HELPER: Get Base URL dynamically
 */
export const getBaseUrl = () => {
  // Prefer explicit NEXT_PUBLIC_APP_URL if configured (and not localhost in production)
  const appUrl = clean(process.env.NEXT_PUBLIC_APP_URL);
  if (appUrl && (!appUrl.includes('localhost') || process.env.NODE_ENV !== 'production')) {
    return appUrl.replace(/\/+$/, '');
  }

  // Production portal domain fallback
  if (process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production') {
    return 'https://portal.academythriveni.com';
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  return appUrl || 'http://localhost:3000';
};

/**
 * CORE SENDER FUNCTION
 */
export async function sendEmail({ to, subject, html, cc, bcc }: { to?: string, subject: string, html: string, cc?: string, bcc?: string }) {
  try {
    const gmail = getGmailClient();
    const userEmail = clean(process.env.EMAIL_USER) || clean(process.env.GMAIL_USER_EMAIL);

    // Construct the raw email
    // Headers must be ASCII. Use RFC 2047 encoding for the subject if it contains non-ASCII characters.
    const encodedSubject = `=?utf-8?B?${Buffer.from(subject).toString('base64')}?=`;

    // Prepare options for header construction
    const options = { cc, bcc };

    const headers = [
      `From: "Training Thriveni" <${userEmail}>`,
      to ? `To: ${to}` : '',
      options?.cc ? `Cc: ${options.cc}` : '',
      options?.bcc ? `Bcc: ${options.bcc}` : '',
      `Subject: ${encodedSubject}`,
      `Content-Type: text/html; charset=utf-8`,
      `MIME-Version: 1.0`,
    ].filter(Boolean).join('\r\n');

    // RFC 5322: Headers and body MUST be separated by CRLF CRLF (\r\n\r\n)
    const str = `${headers}\r\n\r\n${html}`;

    // Encode the string to Base64URL format (Safe for URL)
    const encodedMessage = Buffer.from(str)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const res = await gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: encodedMessage,
      },
    });

    console.log(`✅ Email sent via API to ${to || cc || bcc}: ${res.data.id}`);
    return { success: true, id: res.data.id };
  } catch (error: any) {
    console.error('❌ Email failed via API:', error);
    // Extract more meaningful error from Google API response if available
    const message = error.response?.data?.error?.message || error.message || error;
    return { success: false, error: message };
  }
}

/**
 * WRAPPER: Send an email and track its status in the EmailLog table.
 */
export async function sendTrackedEmail(
  { to, subject, html, cc, bcc }: { to?: string, subject: string, html: string, cc?: string, bcc?: string },
  trackingData: {
    recipientType: string;
    emailType: string;
    sessionId?: string;
  }
) {
  const result = await sendEmail({ to, subject, html, cc, bcc });

  try {
    await db.emailLog.create({
      data: {
        recipientEmail: to || cc || bcc || 'unknown',
        recipientType: trackingData.recipientType,
        emailType: trackingData.emailType,
        subject: subject,
        status: result.success ? "Sent" : "Failed",
        errorMessage: result.error || null,
        sessionId: trackingData.sessionId || null,
      }
    });
  } catch (dbError) {
    console.error("Failed to write to EmailLog:", dbError);
  }

  return result;
}

/**
 * EMAIL FOR MANAGERS (Nominations)
 */
export async function sendApprovalEmail(
  managerEmail: string,
  managerName: string,
  employeeName: string,
  justification: string,
  nominationId: string
) {
  const baseUrl = getBaseUrl();
  const token = generateSecureToken(nominationId);
  const approvalLink = `${baseUrl}/nominations/manager/${nominationId}?token=${token}`;

  const html = `
    <div style="font-family: Helvetica, sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 8px;">
      <h2 style="color: #0056b3;">Nomination Approval Request</h2>
      <p>Dear <strong>${managerName}</strong>,</p>
      <p>A training nomination has been submitted for <strong>${employeeName}</strong>.</p>
      <div style="background: #f9f9f9; padding: 15px; border-left: 4px solid #0056b3; margin: 15px 0;">
        <strong>Justification:</strong><br/>${justification}
      </div>
      <p>Please review the details and provide your decision below:</p>
      <p><a href="${approvalLink}" style="background: #0056b3; color: white; padding: 12px 25px; text-decoration: none; display: inline-block; border-radius: 4px; font-weight: bold;">Review & Approve</a></p>
      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
      <small style="color: #888;">This is an automated message from the Thriveni Training Management System.</small>
    </div>`;

  return await sendEmail({ to: managerEmail, subject: `Action Required: Nomination for ${employeeName}`, html });
}

/**
 * EMAIL FOR EMPLOYEES (Feedback)
 */
export async function sendFeedbackRequestEmail(
  employeeEmail: string,
  employeeName: string,
  programName: string,
  enrollmentId: string
) {
  const baseUrl = getBaseUrl();
  const token = generateSecureToken(enrollmentId);
  const feedbackLink = `${baseUrl}/feedback/employee/${enrollmentId}?token=${token}`;

  const html = `
    <div style="font-family: Helvetica, sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 8px;">
      <h2 style="color: #2e7d32;">Post Training Performance Assessment</h2>
      <p>Dear <strong>${employeeName}</strong>,</p>
      <p>Thank you for participating in the <strong>${programName}</strong> program.</p>
      <p>Your assessment is valuable to us. Please click the button below to submit your evaluation:</p>
      <p><a href="${feedbackLink}" style="background: #2e7d32; color: white; padding: 12px 25px; text-decoration: none; display: inline-block; border-radius: 4px; font-weight: bold;">Submit Assessment</a></p>
      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
      <small style="color: #888;">This is an automated message from the Thriveni Training Management System.</small>
    </div>`;

  return await sendEmail({ to: employeeEmail, subject: `Action Required: Post Training Performance Assessment for ${programName}`, html });
}

/**
 * EMAIL FOR TRAINERS (Reminder)
 */
export async function sendTrainerReminderEmail(
  trainerEmail: string,
  programName: string,
  startDate: Date,
  endDate: Date
) {
  const dateFormatter = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const startDateStr = dateFormatter.format(startDate);
  const endDateStr = dateFormatter.format(endDate);
  const baseUrl = getBaseUrl();

  const html = `
    <div style="font-family: Helvetica, sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 8px;">
      <h2 style="color: #d32f2f;">Reminder: Post-Training Feedback Deadline</h2>
      
      <p>This is a reminder to please proceed for the Post Training Feedback for <strong>${programName}</strong> conducted on <strong>${startDateStr}</strong> to <strong>${endDateStr}</strong>.</p>
      <p>Please ensure to collect the post training feedback from all the participants within next 5 days.</p>
      <p>You can initiate the feedback collection process by clicking the link below:</p>
      <p><a href="${baseUrl}/admin/dashboard/" style="background: #d32f2f; color: white; padding: 12px 25px; text-decoration: none; display: inline-block; border-radius: 4px; font-weight: bold;">Initiate Feedback Collection</a></p>
      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
      <small style="color: #888;">This is an automated message from the Thriveni Training Management System.</small>
    </div>`;

  return await sendEmail({ to: trainerEmail, subject: `Reminder: Post-Training Feedback Deadline - ${programName}`, html });
}


/**
 * EMAIL FOR EMPLOYEES (Feedback Acknowledgment)
 */
export async function sendFeedbackAcknowledgmentEmail(
  email: string,
  name: string,
  programName: string,
  feedbackData: {
    preTraining: number;
    postTraining: number;
    training: number;
    content: number;
    trainer: number;
    material: number;
    recommendation: boolean;
    topicsLearned: string;
    actionPlan: string;
    suggestions: string;
  }
) {
  const html = `
    <div style="font-family: Helvetica, sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 8px;">
      <h2 style="color: #0056b3;">Feedback Received</h2>
      <p>Dear <strong>${name}</strong>,</p>
      <p>Thank you for submitting your feedback for the training program <strong>${programName}</strong>.</p>
      
      <div style="background: #f9f9f9; padding: 15px; border-radius: 6px; margin: 15px 0;">
        <h3 style="margin-top: 0; color: #333;">Your Responses</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Rate your knowledge level BEFORE training:</strong></td>
            <td style="padding: 8px 0; border-bottom: 1px solid #eee;">${feedbackData.preTraining}/5</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Rate your knowledge level After training:</strong></td>
            <td style="padding: 8px 0; border-bottom: 1px solid #eee;">${feedbackData.postTraining}/5</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>How would you rate the overall training?:</strong></td>
            <td style="padding: 8px 0; border-bottom: 1px solid #eee;">${feedbackData.training}/5</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>How would you rate the content?:</strong></td>
            <td style="padding: 8px 0; border-bottom: 1px solid #eee;">${feedbackData.content}/5</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>How would you rate the trainer?:</strong></td>
            <td style="padding: 8px 0; border-bottom: 1px solid #eee;">${feedbackData.trainer}/5</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>How would you rate the material?:</strong></td>
            <td style="padding: 8px 0; border-bottom: 1px solid #eee;">${feedbackData.material}/5</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Would you recommend this training to others?:</strong></td>
            <td style="padding: 8px 0; border-bottom: 1px solid #eee;">${feedbackData.recommendation ? 'Yes' : 'No'}</td>
          </tr>
        </table>

        <div style="margin-top: 15px;">
          <p><strong>Topics Learned:</strong><br/>${feedbackData.topicsLearned || 'N/A'}</p>
          <p><strong>Action Plan:</strong><br/>${feedbackData.actionPlan || 'N/A'}</p>
          <p><strong>Suggestions:</strong><br/>${feedbackData.suggestions || 'N/A'}</p>
        </div>
      </div>

      <p>We appreciate your time and input.</p>
      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
      <small style="color: #888;">This is an automated message from Training Thriveni.</small>
    </div>`;

  return await sendEmail({ to: email, subject: `Feedback Received: ${programName}`, html });
}

/**
 * EMAIL FOR COORDINATORS (Manager Rejection/Disagreement)
 */
export async function sendManagerRejectionNotification(
  managerName: string,
  employeeName: string,
  programName: string,
  managerComment: string,
  trainerEmail?: string | null
) {
  const coordinators = ['pln@thriveni.com', 'bvg@thriveni.com', 'ssd@thriveni.com'];
  if (trainerEmail) {
    coordinators.push(trainerEmail);
  }

  const subject = `Urgent: Manager Disagreed with Feedback - ${employeeName}`;

  const html = `
    <div style="font-family: Helvetica, sans-serif; padding: 20px; border: 1px solid #d32f2f; border-radius: 8px;">
      <h2 style="color: #d32f2f;">Manager Disagreement Alert</h2>
      <p>The manager <strong>${managerName}</strong> has reviewed the post-training feedback for <strong>${employeeName}</strong> for (${programName}) and disagrees with the comments.</p>
      
      <div style="background: #fff5f5; padding: 15px; border-left: 4px solid #d32f2f; margin: 15px 0;">
        <strong>Manager's Comments:</strong><br/>
        ${managerComment}
      </div>

      <p>Please review this candidate's feedback status immediately.</p>
      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
      <small style="color: #888;">Automated Notification</small>
    </div>`;

  // Send to all coordinators (and trainer)
  const promises = coordinators.map(email =>
    sendEmail({ to: email, subject, html })
  );


  await Promise.all(promises);
  return { success: true };
}

/**
 * EMAIL FOR MANAGER (Feedback Review Request)
 */
export async function sendFeedbackReviewRequestEmail(
  managerEmail: string,
  managerName: string | null,
  employeeName: string,
  programName: string,
  enrollmentId: string
) {
  const baseUrl = getBaseUrl();
  const token = generateSecureToken(enrollmentId);
  const managerLink = `${baseUrl}/feedback/manager/${enrollmentId}?token=${token}`;

  const html = `
    <div style="font-family: Helvetica, sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 8px;">
      <h2 style="color: #0056b3;">Post training (30 days) performance feedback</h2>
      <p>Dear <strong>${managerName || 'Manager'}</strong>,</p>
      <p>The employee <strong>${employeeName}</strong> has submitted their post-training (30 days) performance feedback for the program <strong>${programName}</strong>.</p>
      <p>Please review their ratings and provide your validation by clicking the button below:</p>
      <p><a href="${managerLink}" style="background: #0056b3; color: white; padding: 12px 25px; text-decoration: none; display: inline-block; border-radius: 4px; font-weight: bold;">Review Feedback</a></p>
      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
      <small style="color: #888;">This is an automated message from Training Thriveni.</small>
    </div>`;

  return await sendEmail({
    to: managerEmail,
    subject: `Action Required: Feedback Review for ${employeeName}`,
    html
  });
}

/**
 * EMAIL FOR MANAGER (TNI Nomination Approval)
 */
export async function sendTNIApprovalEmail(
  managerEmail: string,
  managerName: string | null,
  employeeName: string,
  programs: string[],
  justification: string,
  empId: string
) {
  const baseUrl = getBaseUrl();
  const token = generateSecureToken(empId);
  const approvalLink = `${baseUrl}/nominations/manager/${empId}?token=${token}`;

  const programsList = programs.map(p => `<li style="margin-bottom: 5px;">${p}</li>`).join('');

  const html = `
    <div style="font-family: Georgia, serif; padding: 20px; border: 1px solid #eee; border-radius: 8px;">
      <h2 style="color: #0056b3;">Action Required: TNI Nomination Approval</h2>
      <p>Dear <strong>${managerName || 'Manager'}</strong>,</p>
      <p><strong>${employeeName}</strong> has submitted nominations for the following training programs:</p>
      
      <ul style="background: #f0f7ff; padding: 15px 15px 15px 30px; border-radius: 6px; color: #333;">
        ${programsList}
      </ul>

      <div style="background: #f9f9f9; padding: 15px; border-left: 4px solid #0056b3; margin: 15px 0;">
        <strong>Justification:</strong><br/>
        <em style="color: #555;">"${justification}"</em>
      </div>

      <p>Please review these requests and provide your approval or rejection.</p>
      <p><a href="${approvalLink}" style="background: #0056b3; color: white; padding: 12px 25px; text-decoration: none; display: inline-block; border-radius: 4px; font-weight: bold;">Review Nominations</a></p>
      
      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
      <small style="color: #888;">This is an automated message from Training Thriveni.</small>
    </div>`;

  return await sendEmail({
    to: managerEmail,
    subject: `Action Required: TNI Nomination Approval for ${employeeName}`,
    html
  });
}

/**
 * EMAIL FOR MANAGER (Training Session Approval)
 */
export async function sendManagerSessionApprovalEmail(
  managerEmail: string,
  managerName: string | null,
  employeeName: string,
  programName: string,
  startDate: Date,
  endDate: Date,
  nominationId: string,
  objectives?: string | null
) {
  const baseUrl = getBaseUrl();
  const token = generateSecureToken(nominationId);
  const approvalLink = `${baseUrl}/manager/approval/${nominationId}?token=${token}`;

  const dateFormatter = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const startDateStr = dateFormatter.format(startDate);
  const endDateStr = dateFormatter.format(endDate);

  const html = `
    <div style="font-family: Helvetica, sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 8px;">
      <h2 style="color: #0056b3;">Training Nomination Approval Required</h2>
      <p>Dear <strong>${managerName || 'Manager'}</strong>,</p>
      <p>Your team member <strong>${employeeName}</strong> has been selected for the following training session:</p>
      
      <div style="background: #f0f7ff; padding: 20px; border-radius: 8px; border-left: 4px solid #0056b3; margin: 20px 0;">
        <h3 style="margin-top: 0; color: #0056b3; margin-bottom: 10px;">${programName}</h3>
        <p style="margin: 5px 0;"><strong>Start Date:</strong> ${startDateStr}</p>
        <p style="margin: 5px 0;"><strong>End Date:</strong> ${endDateStr}</p>
        ${objectives ? `<div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #cce5ff;">
          <h4 style="margin: 0 0 5px 0; color: #0056b3; font-size: 14px;">Program Objectives:</h4>
          <p style="margin: 0; font-size: 14px; color: #444; white-space: pre-wrap;">${objectives}</p>
        </div>` : ''}
      </div>

      <p>As their manager, please review and approve or reject their participation. If rejecting, you will be required to provide a reason.</p>
      
      <div style="margin: 25px 0;">
        <a href="${approvalLink}" style="background-color: #0056b3; color: white; padding: 12px 25px; text-decoration: none; border-radius: 4px; font-weight: bold; display: inline-block;">Review Request</a>
      </div>

      <p style="font-size: 13px; color: #666;">Note: This action is required to finalize their enrollment.</p>
      
      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
      <small style="color: #888;">This is an automated message from the Thriveni Training Management System.</small>
    </div>`;


  return await sendEmail({
    to: managerEmail,
    subject: `Approval Required: Training Session for ${employeeName}`,
    html
  });
}
/**
 * EMAIL FOR BATCH INVITATION (Participants + Managers)
 */
/**
 * EMAIL FOR BATCH INVITATION (Participants + Managers)
 */
export function generateBatchInvitationHtml(
  programName: string,
  startDate: Date,
  endDate: Date,
  startTime: string = "10:00 am",
  endTime: string = "1:00 pm",
  venue: string = "Training classroom, TRC",
  trainerName: string = "Internal/External",
  participants: { empId: string; name: string; designation: string | null }[],
  objectives?: string | null
) {
  const dateFormatter = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  const dateStr = `${dateFormatter.format(startDate)} to ${dateFormatter.format(endDate)}`;

  const rows = participants.map((p, index) => `
    <tr>
      <td style="border: 1px solid #ddd; padding: 8px; text-align: center;">${index + 1}</td>
      <td style="border: 1px solid #ddd; padding: 8px;">${p.empId}</td>
      <td style="border: 1px solid #ddd; padding: 8px;">${p.name}</td>
      <td style="border: 1px solid #ddd; padding: 8px;">${p.designation || '-'}</td>
    </tr>
  `).join('');

  return `
    <div style="font-family: Helvetica, sans-serif; line-height: 1.6; color: #000000ff; padding: 20px;">
      <p>Dear All,</p>
      
      <p>Greetings of the day.</p>
      
      <p>We are delighted to invite the following participants to the "<strong>${programName}</strong>" scheduled from <strong>${dateStr}</strong>.</p>
      
      
      
      <div style="background-color: #f9f9f9; padding: 15px; border-left: 4px solid #0056b3; margin: 20px 0;">
        <h3 style="margin-top: 0; color: #0056b3;">Program Details:</h3>
        <p><strong>Training Name:</strong> ${programName}</p>
        <p><strong>Date:</strong> ${dateStr}</p>
        <p><strong>Time:</strong> ${startTime} to ${endTime}</p>
        <p><strong>Location:</strong> ${venue}</p>
        <p><strong>Trainer Name:</strong> ${trainerName}</p>
        ${objectives ? `<div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #cce5ff;">
          <h4 style="margin: 0 0 5px 0; color: #0056b3; font-size: 14px;">Program Objectives:</h4>
          <p style="margin: 0; font-size: 14px; color: #444; white-space: pre-wrap;">${objectives}</p>
        </div>` : ''}
      </div>

      <div style="background-color: #fff3cd; color: #856404; padding: 15px; border-left: 4px solid #ffeeba; margin: 20px 0;">
        <p style="margin: 0;"><strong>Important Note:</strong> Please ensure you bring your safety shoes and helmet if they are required for this program. If you are travelling from an outstation location, please plan your travel arrangements accordingly.</p>
      </div>

      <h3 style="color: #444; margin-top: 30px;">Confirmed Participants</h3>
      <table style="width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 14px;">
        <thead>
          <tr style="background-color: #0056b3; color: white;">
            <th style="border: 1px solid #ddd; padding: 8px; text-align: center; width: 60px;">Sl No</th>
            <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Emp Id</th>
            <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Name</th>
            <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Designation</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
      
      <hr style="border: 0; border-top: 1px solid #eee; margin: 30px 0;" />
      <small style="color: #888;">This is an automated message from the Thriveni Training Management System.</small>
    </div>
  `;
}

export async function sendBatchInvitationEmail(
  toEmails: string[],
  ccEmails: string[],
  programName: string,
  startDate: Date,
  endDate: Date,
  startTime: string = "10:00 am",
  endTime: string = "1:00 pm",
  venue: string = "Training classroom, TRC",
  trainerName: string = "Internal/External",
  participants: { empId: string; name: string; designation: string | null }[],
  customHtml?: string,
  customSubject?: string,
  sessionId?: string,
  isReminder: boolean = false,
  objectives?: string | null
) {
  const html = customHtml || generateBatchInvitationHtml(programName, startDate, endDate, startTime, endTime, venue, trainerName, participants, objectives);

  // Filter out any invalid emails
  const validTo = toEmails.filter(e => e && e.includes('@'));
  const validCc = ccEmails.filter(e => e && e.includes('@'));

  if (validTo.length === 0) return { success: false, error: "No valid participants found." };

  const dateFormatter = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
  const dateStr = `${dateFormatter.format(startDate)} to ${dateFormatter.format(endDate)}`;

  const subject = customSubject || `Invitation: ${programName} from ${dateStr}`;

  // Send ONE group email to everyone (Participants in TO, Managers in CC)
  const result = await sendEmail({
    to: validTo.join(', '),
    cc: validCc.length > 0 ? validCc.join(', ') : undefined,
    subject,
    html
  });

  // Record individual logs for tracking, even though it was one physical email
  const logPromises = [];

  // Log for Participants
  for (const email of validTo) {
    logPromises.push(
      db.emailLog.create({
        data: {
          recipientEmail: email,
          recipientType: 'Participant',
          emailType: isReminder ? 'BatchReminder' : 'BatchInvitation',
          subject: subject,
          status: result.success ? "Sent" : "Failed",
          errorMessage: result.error || null,
          sessionId: sessionId || null,
        }
      }).catch(err => console.error(`Log failed for ${email}:`, err))
    );
  }

  // Log for Managers
  for (const email of validCc) {
    logPromises.push(
      db.emailLog.create({
        data: {
          recipientEmail: email,
          recipientType: 'Manager',
          emailType: isReminder ? 'BatchReminder' : 'BatchInvitation',
          subject: subject,
          status: result.success ? "Sent" : "Failed",
          errorMessage: result.error || null,
          sessionId: sessionId || null,
        }
      }).catch(err => console.error(`Log failed for ${email}:`, err))
    );
  }

  // Wait for all logging to finish in the background
  await Promise.all(logPromises);

  return result;
}

/**
 * EMAIL FOR ADMINS (New Participant Registration Request Notification)
 * Sends notification to bvg@thriveni.com and cyn@thriveni.com when a walk-in participant submits a registration request.
 */
export async function sendRegistrationRequestNotificationEmail({
  participant,
  batchDetails,
  requestId,
}: {
  participant: {
    empId: string;
    name: string;
    email: string;
    mobile?: string | null;
    grade?: string | null;
    designation?: string | null;
    department?: string | null;
    sectionName?: string | null;
    location?: string | null;
    managerName?: string | null;
    managerEmail?: string | null;
  };
  batchDetails: {
    programName: string;
    trainerName?: string | null;
    startDate?: Date | null;
    endDate?: Date | null;
    location?: string | null;
    sessionId?: string | null;
  };
  requestId?: string;
}) {
  const baseUrl = getBaseUrl();
  const reviewLink = `${baseUrl}/admin/registration-requests`;

  const recipients = ['bvg@thriveni.com', 'cyn@thriveni.com'];
  const to = recipients.join(', ');

  const subject = `New Registration Request: ${participant.name} (${participant.empId}) - ${batchDetails.programName}`;

  let dateStr = 'TBD';
  if (batchDetails.startDate) {
    const dateFormatter = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
    dateStr = batchDetails.endDate
      ? `${dateFormatter.format(new Date(batchDetails.startDate))} to ${dateFormatter.format(new Date(batchDetails.endDate))}`
      : dateFormatter.format(new Date(batchDetails.startDate));
  }

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 650px; margin: 0 auto; padding: 24px; color: #1e293b; line-height: 1.6; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
      <div style="border-bottom: 2px solid #2563eb; padding-bottom: 16px; margin-bottom: 20px;">
        <span style="display: inline-block; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #2563eb; background-color: #eff6ff; padding: 4px 10px; border-radius: 6px; margin-bottom: 8px;">
          Action Required: Admin Confirmation
        </span>
        <h2 style="margin: 0; color: #0f172a; font-size: 20px; font-weight: 800;">
          New Participant Registration Request
        </h2>
        <p style="margin: 4px 0 0 0; font-size: 13px; color: #64748b;">
          A walk-in participant has submitted their profile details to join a training session and is awaiting your review.
        </p>
      </div>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
        <h3 style="margin: 0 0 12px 0; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; font-weight: 700;">
          Target Training Program
        </h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <tr>
            <td style="padding: 4px 0; color: #64748b; width: 140px; font-weight: 500;">Program:</td>
            <td style="padding: 4px 0; color: #0f172a; font-weight: 700;">${batchDetails.programName}</td>
          </tr>
          ${batchDetails.trainerName ? `
          <tr>
            <td style="padding: 4px 0; color: #64748b; font-weight: 500;">Trainer:</td>
            <td style="padding: 4px 0; color: #0f172a;">${batchDetails.trainerName}</td>
          </tr>` : ''}
          ${dateStr !== 'TBD' ? `
          <tr>
            <td style="padding: 4px 0; color: #64748b; font-weight: 500;">Dates:</td>
            <td style="padding: 4px 0; color: #0f172a;">${dateStr}</td>
          </tr>` : ''}
          ${batchDetails.location ? `
          <tr>
            <td style="padding: 4px 0; color: #64748b; font-weight: 500;">Location:</td>
            <td style="padding: 4px 0; color: #0f172a;">${batchDetails.location}</td>
          </tr>` : ''}
        </table>
      </div>

      <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
        <h3 style="margin: 0 0 12px 0; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; font-weight: 700;">
          Participant Details
        </h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 6px 0; color: #64748b; width: 140px; font-weight: 500;">Full Name:</td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${participant.name}</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Employee ID:</td>
            <td style="padding: 6px 0; color: #0f172a; font-family: monospace; font-weight: 700;">${participant.empId}</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Official Email:</td>
            <td style="padding: 6px 0; color: #0f172a;"><a href="mailto:${participant.email}" style="color: #2563eb; text-decoration: none;">${participant.email}</a></td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Mobile:</td>
            <td style="padding: 6px 0; color: #0f172a;">${participant.mobile || '-'}</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Grade / Designation:</td>
            <td style="padding: 6px 0; color: #0f172a;">${participant.grade || '-'} ${participant.designation ? `• ${participant.designation}` : ''}</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Department / Section:</td>
            <td style="padding: 6px 0; color: #0f172a;">${[participant.department, participant.sectionName].filter(Boolean).join(' • ') || '-'}</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Location:</td>
            <td style="padding: 6px 0; color: #0f172a;">${participant.location || '-'}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Reporting Manager:</td>
            <td style="padding: 6px 0; color: #0f172a;">
              ${participant.managerName || '-'} 
              ${participant.managerEmail ? `<span style="color: #64748b; font-size: 12px;">(${participant.managerEmail})</span>` : ''}
            </td>
          </tr>
        </table>
      </div>

      <div style="text-align: center; margin: 24px 0;">
        <a href="${reviewLink}" style="background-color: #2563eb; color: #ffffff; padding: 12px 28px; text-decoration: none; border-radius: 8px; font-weight: 700; font-size: 14px; display: inline-block; box-shadow: 0 2px 4px rgba(37, 99, 235, 0.2);">
          Review & Approve Request
        </a>
      </div>

      <div style="border-top: 1px solid #e2e8f0; padding-top: 16px; margin-top: 24px; text-align: center;">
        <p style="margin: 0; font-size: 12px; color: #94a3b8;">
          You can also navigate to <strong>Admin Portal &rarr; Registration Requests</strong> to approve or reject this request.
        </p>
        <p style="margin: 4px 0 0 0; font-size: 11px; color: #cbd5e1;">
          This is an automated notification from the Thriveni Training Management System.
        </p>
      </div>
    </div>
  `;

  const result = await sendEmail({
    to,
    subject,
    html
  });

  // Log in EmailLog
  try {
    for (const email of recipients) {
      await db.emailLog.create({
        data: {
          recipientEmail: email,
          recipientType: 'Admin',
          emailType: 'RegistrationRequestNotification',
          subject,
          status: result.success ? 'Sent' : 'Failed',
          errorMessage: result.error || null,
          sessionId: batchDetails.sessionId || null,
        }
      }).catch(err => console.error(`Failed to log email for ${email}:`, err));
    }
  } catch (err) {
    console.error('Error logging registration request notification email:', err);
  }

  return result;
}



export async function sendPasswordResetEmail({
  to,
  name,
  resetUrl,
}: {
  to: string;
  name?: string | null;
  resetUrl: string;
}) {
  const displayName = name?.trim() || 'User';
  const subject = 'Reset Your Password — Thriveni Training Portal';
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; background: #ffffff;">
      <div style="background: #0f172a; padding: 24px; text-align: center; color: #ffffff;">
        <h2 style="margin: 0; font-size: 20px;">Password Reset Request</h2>
      </div>
      <div style="padding: 28px 24px; color: #334155; font-size: 15px; line-height: 1.6;">
        <p style="margin-top: 0;">Hi <strong>${displayName}</strong>,</p>
        <p>We received a request to reset the password for your Thriveni Training Portal account.</p>
        <p style="margin: 28px 0; text-align: center;">
          <a href="${resetUrl}" style="display: inline-block; background: #0f172a; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 8px;">
            Reset Password
          </a>
        </p>
        <p style="font-size: 13px; color: #64748b;">
          This link will expire in <strong>30 minutes</strong> and can only be used once. If you did not request a password reset, you can safely ignore this email.
        </p>
        <p style="font-size: 12px; color: #94a3b8; word-break: break-all;">
          If the button doesn't work, copy and paste this link into your browser:<br />
          ${resetUrl}
        </p>
      </div>
    </div>
  `;

  return sendEmail({ to, subject, html });
}

/**
 * CONSOLIDATED POST-TRAINING ASSESSMENT EMAIL (Step 1: Employee Self-Assessment)
 */
export async function sendPeriodAssessmentEmployeeEmail({
  employeeEmail,
  employeeName,
  periodLabel,
  programNames,
  assessmentId,
}: {
  employeeEmail: string;
  employeeName: string;
  periodLabel: string;
  programNames: string[];
  assessmentId: string;
}) {
  const baseUrl = getBaseUrl();
  const token = generateSecureToken(assessmentId);
  const assessmentLink = `${baseUrl}/assessment/employee/${assessmentId}?token=${token}`;
  const programsListHtml = programNames
    .map((name) => `<li style="margin: 4px 0;">${name}</li>`)
    .join('');

  const html = `
    <div style="font-family: Helvetica, Arial, sans-serif; padding: 20px; border: 1px solid #e2e8f0; border-radius: 10px; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #1e3a8a; margin-top: 0;">30<sup style="font-size: 0.65em;">(+)</sup> Days Post-Training Effectiveness Feedback (${periodLabel})</h2>
      <p>Dear <strong>${employeeName}</strong>,</p>
      <p>Based on your training attendance during <strong>${periodLabel}</strong>, please complete your consolidated 30<sup style="font-size: 0.7em;">(+)</sup> Days Post-Training Effectiveness Feedback covering the following program(s):</p>
      <ul style="background: #f8fafc; padding: 12px 28px; border-radius: 8px; border: 1px solid #e2e8f0; color: #334155;">
        ${programsListHtml}
      </ul>
      <p>Once you submit your feedback, it will be routed to your Reporting Manager for validation.</p>
      <p style="margin: 24px 0;">
        <a href="${assessmentLink}" style="background: #1e3a8a; color: white; padding: 12px 24px; text-decoration: none; display: inline-block; border-radius: 6px; font-weight: bold;">
          Click here to open the feedback form
      </p>
      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
      <small style="color: #888;">This is an automated message from the Thriveni Training Management System.</small>
    </div>`;

  return await sendEmail({
    to: employeeEmail,
    subject: `Action Required: 30(+) Days Post-Training Effectiveness Feedback (${periodLabel})`,
    html,
  });
}

/**
 * CONSOLIDATED POST-TRAINING ASSESSMENT EMAIL (Step 2: Manager Review)
 */
export async function sendPeriodAssessmentManagerEmail({
  managerEmail,
  managerName,
  employeeName,
  periodLabel,
  programNames,
  assessmentId,
}: {
  managerEmail: string;
  managerName?: string | null;
  employeeName: string;
  periodLabel: string;
  programNames: string[];
  assessmentId: string;
}) {
  const baseUrl = getBaseUrl();
  const token = generateSecureToken(assessmentId);
  const reviewLink = `${baseUrl}/assessment/manager/${assessmentId}?token=${token}`;
  const programsListHtml = programNames
    .map((name) => `<li style="margin: 4px 0;">${name}</li>`)
    .join('');

  const html = `
    <div style="font-family: Helvetica, Arial, sans-serif; padding: 20px; border: 1px solid #e2e8f0; border-radius: 10px; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #312e81; margin-top: 0;">Manager 30<sup style="font-size: 0.65em;">(+)</sup> Days Post-Training Effectiveness Feedback (${periodLabel})</h2>
      <p>Dear <strong>${managerName || 'Reporting Manager'}</strong>,</p>
      <p><strong>${employeeName}</strong> has completed their 30<sup style="font-size: 0.7em;">(+)</sup> Days Post-Training Effectiveness Feedback for <strong>${periodLabel}</strong> covering:</p>
      <ul style="background: #f8fafc; padding: 12px 28px; border-radius: 8px; border: 1px solid #e2e8f0; color: #334155;">
        ${programsListHtml}
      </ul>
      <p>Please review and validate their effectiveness ratings below:</p>
      <p style="margin: 24px 0;">
        <a href="${reviewLink}" style="background: #312e81; color: white; padding: 12px 24px; text-decoration: none; display: inline-block; border-radius: 6px; font-weight: bold;">
          Review & Validate Feedback
        </a>
      </p>
      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
      <small style="color: #888;">This is an automated message from the Thriveni Training Management System.</small>
    </div>`;

  return await sendEmail({
    to: managerEmail,
    subject: `Manager Review Required: ${employeeName} — 30(+) Days Post-Training Effectiveness Feedback (${periodLabel})`,
    html,
  });
}
