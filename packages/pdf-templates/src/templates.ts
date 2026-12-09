/**
 * @selaura/pdf-templates - Parameterized HTML templates for PDF generation
 * 
 * Standardized HTML templates that are rendered server-side and converted to PDFs
 * using @react-pdf/renderer or similar. Templates are parameterized with institution
 * data and passed variables.
 * 
 * Used by: NotificationModule, StorageModule in @selaura/api
 *          Selaura Staff (My Salary Slips, Duty Orders, Agendas)
 *          Selaura Console (PDF exports)
 */

// ============================================================
// Template Types - Define the variable shapes for each template
// ============================================================

/** Agenda/Notice template variables */
export interface AgendaTemplateVars {
  institutionName: string;
  documentPrefix: string; // e.g., 'SMCE' or custom
  agendaTitle: string;
  agendaContent: string;
  agendaDate: string;
  agendaDeadline?: string;
  targetAudience: 'ALL' | 'DEPARTMENT' | 'COMMITTEE' | 'COHORT' | 'INDIVIDUAL';
  issuedBy: string;
  issuedAt: string;
  documentId: string;
  qrCodeUrl?: string; // Optional QR code for scanner grants
}

/** Meeting Minutes template variables */
export interface MinutesTemplateVars {
  institutionName: string;
  documentPrefix: string;
  meetingTitle: string;
  meetingDate: string;
  meetingTime: string;
  location: string;
  chairperson: string;
  attendees: string[];
  agendaItems: {
    item: string;
    discussion: string;
    decision: string;
    actionBy?: string;
    deadline?: string;
  }[];
  apologies: string[];
  nextMeetingDate?: string;
  documentId: string;
}

/** Duty Order template variables */
export interface DutyOrderTemplateVars {
  institutionName: string;
  departmentName: string;
  hodName: string;
  dutyDate: string;
  dutyType: 'EXAM_DUTY' | 'COMMITTEE_DUTY' | 'EVENT_SCAN';
  invigilators: {
    name: string;
    designation: string;
    department: string;
    contact: string;
  }[];
  examHall: {
    name: string;
    roomCode: string;
    capacity: number;
  };
  totalDutySlots: number;
  assignedSlots: number;
  remainingSlots: number;
  signatureRequired: boolean;
  issuedBy: string;
  issuedAt: string;
  documentId: string;
}

/** Payslip template variables */
export interface PayslipTemplateVars {
  institutionName: string;
  employeeName: string;
  employeeId: string;
  designation: string;
  department: string;
  salaryCycle: {
    cycleName: string;
    startDate: string;
    endDate: string;
    status: 'DRAFT' | 'PUBLISHED' | 'APPROVED';
  };
  grossSalary: number;
  deductions: {
    name: string;
    amount: number;
    type: 'TAX' | 'PF' | 'ProfessionalTax' | 'Other';
  }[];
  netSalary: number;
  bankDetails: {
    accountNumber: string;
    bankName: string;
    IFSC: string;
  };
  pan: string;
  aadhaar: string;
  signatureImage?: string; // Base64 or URL
  generatedAt: string;
  generatedBy: string;
  documentId: string;
}

/** Salary Acquittance Register template variables */
export interface SalaryRegisterTemplateVars {
  institutionName: string;
  departmentName: string;
  salaryCycle: {
    cycleName: string;
    startDate: string;
    endDate: string;
  };
  totalStaff: number;
  totalGrossSalary: number;
  totalNetSalary: number;
  staffEntries: {
    slNo: number;
    employeeName: string;
    employeeId: string;
    designation: string;
    basicSalary: number;
    hra: number;
    allowances: number;
    totalDeductions: number;
    netSalary: number;
    bankName: string;
    accountNumber: string;
    status: 'PENDING' | 'PUBLISHED' | 'APPROVED';
  }[];
  generatedAt: string;
  generatedBy: string;
  documentId: string;
}

/** Exam Time Table template variables */
export interface ExamTimeTableTemplateVars {
  institutionName: string;
  departmentName: string;
  examDate: string;
  subject: string;
  paperCode: string;
  duration: string;
  totalStudents: number;
  invigilatorsRequired: number;
  invigilatorsAssigned: number;
  instructions: string[];
  signatureRequired: boolean;
  issuedBy: string;
  issuedAt: string;
  documentId: string;
}

// ============================================================
// HTML Template Literals
// ============================================================

/**
 * Agenda/Notice HTML Template
 * Renders a professional notice with institution branding, QR code placeholder, and read receipt tracking.
 */
export const agendaTemplate = (
  vars: AgendaTemplateVars
): string => `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${vars.agendaTitle}</title>
    <style>
      @page {
        size: A4;
        margin: 2cm 2.5cm;
      }
      body {
        font-family: 'Outfit', system-ui, sans-serif;
        margin: 0;
        padding: 0;
        color: var(--color-on-surface);
        background: var(--color-surface);
        line-height: 1.6;
      }
      .container {
        max-width: 21cm;
        margin: 0 auto;
        padding: 0;
      }
      .header {
        border-bottom: 2px solid var(--color-border);
        padding-bottom: 1rem;
        margin-bottom: 1rem;
      }
      .branding {
        display: flex;
        align-items: center;
        gap: 1rem;
        margin-bottom: 1.5rem;
      }
      .branding .logo {
        width: 40px;
        height: 40px;
        background: var(--color-brand);
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        color: var(--color-onBrand);
        font-size: 1.2rem;
      }
      .branding .name {
        font-size: 1.5rem;
        font-weight: bold;
        color: var(--color-brand);
      }
      .title {
        font-size: 1.8rem;
        font-weight: bold;
        color: var(--color-brand);
        text-align: center;
        margin: 1rem 0;
      }
      .meta {
        font-size: 0.9rem;
        color: var(--color-text-muted);
        margin-bottom: 1rem;
      }
      .content {
        font-size: 1rem;
        margin-bottom: 1.5rem;
      }
      .footer {
        margin-top: 2rem;
        padding-top: 1rem;
        border-top: 1px solid var(--color-divider);
        font-size: 0.8rem;
        color: var(--color-text-muted);
        text-align: center;
      }
      .qr-container {
        margin: 1rem 0;
        text-align: center;
      }
      .qr-container qr {
        width: 80px;
        height: 80px;
      }
    </style>
  </head>
  <body>
    <div class="container">
      ${vars.documentPrefix ? `
        <div class="branding">
          <div class="logo">${vars.documentPrefix.charAt(0)}</div>
          <div class="name">${vars.institutionName}</div>
        </div>
      ` : ''}
      <h1 class="title">${vars.agendaTitle}</h1>
      <div class="meta">
        <strong>Date:</strong> ${vars.agendaDate}
        ${vars.agendaDeadline ? `<br><strong>Deadline:</strong> ${vars.agendaDeadline}` : ''}
        ${vars.targetAudience !== 'ALL' ? `<br><strong>Audience:</strong> ${vars.targetAudience}` : ''}
      </div>
      <div class="content">
        ${vars.agendaContent}
      </div>
      ${vars.qrCodeUrl ? `
        <div class="qr-container">
          <qr src="${vars.qrCodeUrl}" alt="Agenda QR Code"></qr>
        </div>
      ` : ''}
      <div class="footer">
        <p>Issued by: ${vars.issuedBy}</p>
        <p>Issued at: ${vars.issuedAt}</p>
        <p>Document ID: ${vars.documentId}</p>
      </div>
    </div>
  </body>
  </html>
`;

/**
 * Meeting Minutes HTML Template
 * Renders professional meeting minutes with attendee list and action items.
 */
export const minutesTemplate = (vars: MinutesTemplateVars): string => `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Meeting Minutes: ${vars.meetingTitle}</title>
    <style>
      @page {
        size: A4;
        margin: 2cm 2.5cm;
      }
      body {
        font-family: 'Outfit', system-ui, sans-serif;
        margin: 0;
        padding: 0;
        color: var(--color-on-surface);
        background: var(--color-surface);
        line-height: 1.6;
      }
      .container {
        max-width: 21cm;
        margin: 0 auto;
        padding: 0;
      }
      .header {
        border-bottom: 2px solid var(--color-border);
        padding-bottom: 1rem;
        margin-bottom: 1rem;
      }
      .branding {
        display: flex;
        align-items: center;
        gap: 1rem;
        margin-bottom: 1.5rem;
      }
      .branding .logo {
        width: 40px;
        height: 40px;
        background: var(--color-brand);
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        color: var(--color-onBrand);
        font-size: 1.2rem;
      }
      .branding .name {
        font-size: 1.5rem;
        font-weight: bold;
        color: var(--color-brand);
      }
      .title {
        font-size: 1.8rem;
        font-weight: bold;
        color: var(--color-brand);
        text-align: center;
        margin: 1rem 0;
      }
      .meta {
        font-size: 0.9rem;
        color: var(--color-text-muted);
        margin-bottom: 1.5rem;
      }
      .section {
        margin-bottom: 1.5rem;
      }
      .section-title {
        font-size: 1.1rem;
        font-weight: bold;
        color: var(--color-brand);
        border-bottom: 1px solid var(--color-divider);
        padding-bottom: 0.5rem;
        margin-bottom: 0.5rem;
      }
      .agenda-item {
        margin-bottom: 1rem;
        padding-bottom: 0.5rem;
        border-bottom: 1px solid var(--color-divider);
      }
      .agenda-item:last-child {
        border-bottom: none;
        margin-bottom: 0;
      }
      .attendees-list {
        margin-top: 1rem;
      }
      .attendee {
        display: inline-block;
        margin-right: 0.5rem;
        margin-bottom: 0.25rem;
        font-size: 0.85rem;
      }
      .footer {
        margin-top: 2rem;
        padding-top: 1rem;
        border-top: 1px solid var(--color-divider);
        font-size: 0.8rem;
        color: var(--color-text-muted);
        text-align: center;
      }
    </style>
  </head>
  <body>
    <div class="container">
      ${vars.documentPrefix ? `
        <div class="branding">
          <div class="logo">${vars.documentPrefix.charAt(0)}</div>
          <div class="name">${vars.institutionName}</div>
        </div>
      ` : ''}
      <h1 class="title">Meeting Minutes</h1>
      <div class="meta">
        <strong>Meeting:</strong> ${vars.meetingTitle}<br>
        <strong>Date:</strong> ${vars.meetingDate}<br>
        <strong>Time:</strong> ${vars.meetingTime}<br>
        <strong>Location:</strong> ${vars.location}
      </div>
      <div class="section">
        <div class="section-title">Attendees</div>
        <div class="attendees-list">
          ${vars.attendees.map((a) => `<span class="attendee">${a}</span>`).join('')}
        </div>
      </div>
      <div class="section">
        <div class="section-title">Agenda Items & Decisions</div>
        ${vars.agendaItems.map((item, index) => `
          <div class="agenda-item">
            <strong>${index + 1}. ${item.item}</strong>
            <p>${item.discussion}</p>
            <p><strong>Decision:</strong> ${item.decision}</p>
            ${item.actionBy ? `<p><strong>Action by:</strong> ${item.actionBy}</p>` : ''}
            ${item.deadline ? `<p><strong>Deadline:</strong> ${item.deadline}</p>` : ''}
          </div>
        `).join('')}
      </div>
      ${vars.apologies.length > 0 ? `
        <div class="section">
          <div class="section-title">Apologies</div>
          <div class="attendees-list">
            ${vars.apologies.map((a) => `<span class="attendee">${a}</span>`).join('')}
          </div>
        </div>
      ` : ''}
      ${vars.nextMeetingDate ? `
        <div class="section">
          <div class="section-title">Next Meeting</div>
          <p><strong>Date:</strong> ${vars.nextMeetingDate}</p>
        </div>
      ` : ''}
      <div class="footer">
        <p>Document ID: ${vars.documentId}</p>
        <p>Generated: ${new Date().toLocaleString()}</p>
      </div>
    </div>
  </body>
  </html>
`;

/**
 * Duty Order HTML Template
 * Renders a professional exam duty allotment order.
 */
export const dutyOrderTemplate = (vars: DutyOrderTemplateVars): string => `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Duty Order</title>
    <style>
      @page {
        size: A4;
        margin: 2cm 2.5cm;
      }
      body {
        font-family: 'Outfit', system-ui, sans-serif;
        margin: 0;
        padding: 0;
        color: var(--color-on-surface);
        background: var(--color-surface);
        line-height: 1.6;
      }
      .container {
        max-width: 21cm;
        margin: 0 auto;
        padding: 0;
      }
      .header {
        border-bottom: 2px solid var(--color-border);
        padding-bottom: 1rem;
        margin-bottom: 1rem;
      }
      .branding {
        display: flex;
        align-items: center;
        gap: 1rem;
        margin-bottom: 1.5rem;
      }
      .branding .logo {
        width: 40px;
        height: 40px;
        background: var(--color-brand);
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        color: var(--color-onBrand);
        font-size: 1.2rem;
      }
      .branding .name {
        font-size: 1.5rem;
        font-weight: bold;
        color: var(--color-brand);
      }
      .title {
        font-size: 1.8rem;
        font-weight: bold;
        color: var(--color-brand);
        text-align: center;
        margin: 1rem 0;
      }
      .title-small {
        font-size: 1.2rem;
        color: var(--color-text-secondary);
        text-align: center;
        margin-bottom: 1rem;
      }
      .meta {
        font-size: 0.9rem;
        color: var(--color-text-muted);
        margin-bottom: 1.5rem;
      }
      .table {
        width: 100%;
        border-collapse: collapse;
        margin: 1rem 0;
      }
      .table th, .table td {
        border: 1px solid var(--color-divider);
        padding: 8px 12px;
        font-size: 0.85rem;
        text-align: left;
      }
      .table th {
        background: var(--color-brand-light);
        font-weight: bold;
      }
      .table tr:nth-child(even) {
        background: var(--color-brand-light);
      }
      .invigilator-row {
        cursor: pointer;
      }
      .footer {
        margin-top: 2rem;
        padding-top: 1rem;
        border-top: 1px solid var(--color-divider);
        font-size: 0.8rem;
        color: var(--color-text-muted);
        text-align: center;
      }
    </style>
  </head>
  <body>
    <div class="container">
      ${vars.documentPrefix ? `
        <div class="branding">
          <div class="logo">${vars.documentPrefix.charAt(0)}</div>
          <div class="name">${vars.institutionName}</div>
        </div>
      ` : ''}
      <h1 class="title">Duty Order</h1>
      <div class="title-small">${vars.dutyType.replace('_', ' ').toUpperCase()}</div>
      <div class="meta">
        <strong>Date:</strong> ${vars.dutyDate}<br>
        <strong>Department:</strong> ${vars.departmentName}<br>
        <strong>HOD:</strong> ${vars.hodName}<br>
        <strong>Total Slots:</strong> ${vars.totalDutySlots}<br>
        <strong>Assigned:</strong> ${vars.assignedSlots}<br>
        <strong>Remaining:</strong> ${vars.remainingSlots}
      </div>
      ${vars.invigilators.length > 0 ? `
        <div class="section">
          <strong>Invigilators Assigned</strong>
          <table class="table">
            <thead>
              <tr>
                <th>Sl No</th>
                <th>Name</th>
                <th>Designation</th>
                <th>Department</th>
                <th>Contact</th>
              </tr>
            </thead>
            <tbody>
              ${vars.invigilators.map((inv, i) => `
                <tr class="invigilator-row">
                  <td>${i + 1}</td>
                  <td>${inv.name}</td>
                  <td>${inv.designation}</td>
                  <td>${inv.department}</td>
                  <td>${inv.contact}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : ''}
      <div class="footer">
        <p>Document ID: ${vars.documentId}</p>
        <p>Generated: ${new Date().toLocaleString()}</p>
        ${vars.signatureRequired ? '<p>Signature required upon duty completion</p>' : ''}
      </div>
    </div>
  </body>
  </html>
`;

/**
 * Payslip HTML Template
 * Renders a professional employee payslip with all salary components.
 */
export const payslipTemplate = (vars: PayslipTemplateVars): string => `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Payslip - ${vars.employeeName}</title>
    <style>
      @page {
        size: A4;
        margin: 2cm 2.5cm;
      }
      body {
        font-family: 'Outfit', system-ui, sans-serif;
        margin: 0;
        padding: 0;
        color: var(--color-on-surface);
        background: var(--color-surface);
        line-height: 1.6;
      }
      .container {
        max-width: 21cm;
        margin: 0 auto;
        padding: 0;
      }
      .header {
        border-bottom: 2px solid var(--color-border);
        padding-bottom: 1rem;
        margin-bottom: 1rem;
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
      }
      .branding {
        display: flex;
        align-items: center;
        gap: 1rem;
      }
      .branding .logo {
        width: 40px;
        height: 40px;
        background: var(--color-brand);
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        color: var(--color-onBrand);
        font-size: 1.2rem;
      }
      .branding .name {
        font-size: 1.5rem;
        font-weight: bold;
        color: var(--color-brand);
      }
      .title {
        font-size: 1.8rem;
        font-weight: bold;
        color: var(--color-brand);
        text-align: center;
        margin: 1rem 0;
      }
      .subtitle {
        font-size: 1rem;
        color: var(--color-text-muted);
        text-align: center;
        margin-bottom: 1.5rem;
      }
      .section {
        margin-bottom: 1.5rem;
      }
      .section-title {
        font-size: 1rem;
        font-weight: bold;
        color: var(--color-brand);
        border-bottom: 1px solid var(--color-divider);
        padding-bottom: 0.5rem;
        margin-bottom: 0.5rem;
      }
      .salary-component {
        display: flex;
        justify-content: space-between;
        margin: 4px 0;
        font-size: 0.9rem;
      }
      .salary-component .label {
        color: var(--color-text-secondary);
      }
      .salary-component .value {
        font-weight: bold;
        color: var(--color-brand);
      }
      .totals {
        margin-top: 1rem;
        padding-top: 1rem;
        border-top: 1px solid var(--color-divider);
        font-size: 1rem;
      }
      .totals .total {
        font-size: 1.2rem;
        font-weight: bold;
        color: var(--color-brand);
      }
      .footer {
        margin-top: 2rem;
        padding-top: 1rem;
        border-top: 1px solid var(--color-divider);
        font-size: 0.8rem;
        color: var(--color-text-muted);
        text-align: center;
      }
    </style>
  </head>
  <body>
    <div class="container">
      ${vars.documentPrefix ? `
        <div class="branding">
          <div class="logo">${vars.documentPrefix.charAt(0)}</div>
          <div class="name">${vars.institutionName}</div>
        </div>
      ` : ''}
      <h1 class="title">PAYSLIP</h1>
      <div class="subtitle">${vars.salaryCycle.cycleName}</div>
      
      <div class="section">
        <div class="section-title">Employee Details</div>
        <div class="salary-component">
          <span class="label">Employee Name:</span>
          <span class="value">${vars.employeeName}</span>
        </div>
        <div class="salary-component">
          <span class="label">Employee ID:</span>
          <span class="value">${vars.employeeId}</span>
        </div>
        <div class="salary-component">
          <span class="label">Designation:</span>
          <span class="value">${vars.designation}</span>
        </div>
        <div class="salary-component">
          <span class="label">Department:</span>
          <span class="value">${vars.department}</span>
        </div>
      </div>
      
      <div class="section">
        <div class="section-title">Salary Components</div>
        <div class="salary-component">
          <span class="label">Basic Salary</span>
          <span class="value">${vars.grossSalary}</span>
        </div>
        ${vars.deductions.map((ded) => `
          <div class="salary-component">
            <span class="label">${ded.name}</span>
            <span class="value">-${ded.amount}</span>
          </div>
        `).join('')}
        <div class="totals">
          <div class="salary-component">
            <span class="label">Net Salary</span>
            <span class="value">${vars.netSalary}</span>
          </div>
        </div>
      </div>
      
      <div class="section">
        <div class="section-title">Bank Details</div>
        <div class="salary-component">
          <span class="label">Account Number</span>
          <span class="value">${vars.bankDetails.accountNumber}</span>
        </div>
        <div class="salary-component">
          <span class="label">Bank Name</span>
          <span class="value">${vars.bankDetails.bankName}</span>
        </div>
        <div class="salary-component">
          <span class="label">IFSC</span>
          <span class="value">${vars.bankDetails.IFSC}</span>
        </div>
      </div>
      
      ${vars.pan ? `
        <div class="section">
          <div class="section-title">Tax Information</div>
          <div class="salary-component">
            <span class="label">PAN</span>
            <span class="value">${vars.pan}</span>
          </div>
        </div>
      ` : ''}
      
      ${vars.aadhaar ? `
        <div class="section">
          <div class="section-title">Aadhaar</div>
          <div class="salary-component">
            <span class="label">Aadhaar</span>
            <span class="value">${vars.aadhaar}</span>
          </div>
        </div>
      ` : ''}
      
      <div class="signature-section">
        <p>Signature: <img src="${vars.signatureImage || ''}" alt="Signature" style="width: 80px; height: 30px;"></p>
      </div>
      
      <div class="footer">
        <p>Generated: ${vars.generatedAt}</p>
        <p>Generated by: ${vars.generatedBy}</p>
        <p>Document ID: ${vars.documentId}</p>
        <p>This is a computer-generated payslip. No signature required for digital version.</p>
      </div>
    </div>
  </body>
  </html>
`;

/**
 * Salary Acquittance Register HTML Template
 * Renders a comprehensive register of all staff salary payments for a cycle.
 */
export const salaryRegisterTemplate = (vars: SalaryRegisterTemplateVars): string => `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Salary Acquittance Register</title>
    <style>
      @page {
        size: A4;
        margin: 2cm 2.5cm;
      }
      body {
        font-family: 'Outfit', system-ui, sans-serif;
        margin: 0;
        padding: 0;
        color: var(--color-on-surface);
        background: var(--color-surface);
        line-height: 1.6;
      }
      .container {
        max-width: 21cm;
        margin: 0 auto;
        padding: 0;
      }
      .header {
        border-bottom: 2px solid var(--color-border);
        padding-bottom: 1rem;
        margin-bottom: 1rem;
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
      }
      .branding {
        display: flex;
        align-items: center;
        gap: 1rem;
      }
      .branding .logo {
        width: 40px;
        height: 40px;
        background: var(--color-brand);
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        color: var(--color-onBrand);
        font-size: 1.2rem;
      }
      .branding .name {
        font-size: 1.5rem;
        font-weight: bold;
        color: var(--color-brand);
      }
      .title {
        font-size: 1.8rem;
        font-weight: bold;
        color: var(--color-brand);
        text-align: center;
        margin: 1rem 0;
      }
      .subtitle {
        font-size: 1rem;
        color: var(--color-text-muted);
        text-align: center;
        margin-bottom: 1.5rem;
      }
      .section {
        margin-bottom: 1.5rem;
      }
      .section-title {
        font-size: 1rem;
        font-weight: bold;
        color: var(--color-brand);
        border-bottom: 1px solid var(--color-divider);
        padding-bottom: 0.5rem;
        margin-bottom: 0.5rem;
      }
      .register-table {
        width: 100%;
        border-collapse: collapse;
        min-width: 100%;
        font-size: 0.75rem;
      }
      .register-table th,
      .register-table td {
        border: 1px solid var(--color-divider);
        padding: 6px 8px;
        text-align: left;
        vertical-align: top;
      }
      .register-table th {
        background: var(--color-brand);
        color: var(--color-onBrand);
        font-weight: bold;
        white-space: nowrap;
      }
      .register-table tr:nth-child(even) {
        background: var(--color-brand-light);
      }
      .register-table .name {
        font-weight: 500;
      }
      .register-table .amount {
        text-align: right;
        font-weight: bold;
        color: var(--color-brand);
      }
      .totals-row {
        font-weight: bold;
        background: var(--color-brand) !important;
        color: var(--color-onBrand) !important;
      }
      .footer {
        margin-top: 2rem;
        padding-top: 1rem;
        border-top: 1px solid var(--color-divider);
        font-size: 0.8rem;
        color: var(--color-text-muted);
        text-align: center;
      }
    </style>
  </head>
  <body>
    <div class="container">
      ${vars.documentPrefix ? `
        <div class="branding">
          <div class="logo">${vars.documentPrefix.charAt(0)}</div>
          <div class="name">${vars.institutionName}</div>
        </div>
      ` : ''}
      <h1 class="title">SALARY ACQUITTANCE REGISTER</h1>
      <div class="subtitle">${vars.salaryCycle.cycleName} (${vars.salaryCycle.startDate} - ${vars.salaryCycle.endDate})</div>
      
      <div class="section">
        <div class="section-title">Summary</div>
        <div class="salary-component">
          <span class="label">Total Staff</span>
          <span class="value">${vars.totalStaff}</span>
        </div>
        <div class="salary-component">
          <span class="label">Total Gross</span>
          <span class="value">${vars.totalGrossSalary}</span>
        </div>
        <div class="salary-component">
          <span class="label">Total Net</span>
          <span class="value">${vars.totalNetSalary}</span>
        </div>
      </div>
      
      <div class="section">
        <div class="section-title">Staff Payment Details</div>
        <table class="register-table">
          <thead>
            <tr>
              <th>S.No</th>
              <th class="name">Employee Name</th>
              <th class="name">Employee ID</th>
              <th>Designation</th>
              <th>Basic</th>
              <th>HRA</th>
              <th>Allow.</th>
              <th>Total Ded.</th>
              <th class="amount">Net</th>
              <th>Bank</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${vars.staffEntries.map((entry, i) => `
              <tr>
                <td>${i + 1}</td>
                <td class="name">${entry.employeeName}</td>
                <td>${entry.employeeId}</td>
                <td>${entry.designation}</td>
                <td>${entry.basicSalary}</td>
                <td>${entry.hra}</td>
                <td>${entry.allowances}</td>
                <td>${entry.totalDeductions}</td>
                <td class="amount">${entry.netSalary}</td>
                <td>${entry.bankName}</td>
                <td><span style="font-size: 0.65rem; padding: 2px 6px; border-radius: 3px; 
                  background: ${entry.status === 'PENDING' ? 'var(--color-warning-light)' : 
                  entry.status === 'PUBLISHED' ? 'var(--color-success-light)' : 
                  'var(--color-error-light)';
                  color: ${entry.status === 'PENDING' ? 'var(--color-warning)' : 
                  entry.status === 'PUBLISHED' ? 'var(--color-success)' : 
                  'var(--color-error)'};
                ">
                  ${entry.status}
                }</span></td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr class="totals-row">
              <td colspan="4" style="text-align: right; font-size: 1rem;">Total</td>
              <td></td>
              <td></td>
              <td></td>
              <td></td>
              <td style="text-align: right; font-size: 1rem; font-weight: bold;">${vars.totalNetSalary}</td>
              <td></td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>
      
      <div class="footer">
        <p>Generated: ${vars.generatedAt}</p>
        <p>Generated by: ${vars.generatedBy}</p>
        <p>Document ID: ${vars.documentId}</p>
        <p>This register certifies that all salary payments have been verified and approved.</p>
      </div>
    </div>
  </body>
  </html>
`);

/**
 * Exam Time Table HTML Template
 * Renders the exam timetable for a specific exam date.
 */
export const examTimeTableTemplate = (vars: ExamTimeTableTemplateVars): string => `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Exam Time Table</title>
    <style>
      @page {
        size: A4;
        margin: 2cm 2.5cm;
      }
      body {
        font-family: 'Outfit', system-ui, sans-serif;
        margin: 0;
        padding: 0;
        color: var(--color-on-surface);
        background: var(--color-surface);
        line-height: 1.6;
      }
      .container {
        max-width: 21cm;
        margin: 0 auto;
        padding: 0;
      }
      .header {
        border-bottom: 2px solid var(--color-border);
        padding-bottom: 1rem;
        margin-bottom: 1rem;
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
      }
      .branding {
        display: flex;
        align-items: center;
        gap: 1rem;
      }
      .branding .logo {
        width: 40px;
        height: 40px;
        background: var(--color-brand);
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        color: var(--color-onBrand);
        font-size: 1.2rem;
      }
      .branding .name {
        font-size: 1.5rem;
        font-weight: bold;
        color: var(--color-brand);
      }
      .title {
        font-size: 1.8rem;
        font-weight: bold;
        color: var(--color-brand);
        text-align: center;
        margin: 1rem 0;
      }
      .exam-details {
        background: var(--color-brand-light);
        padding: 1rem;
        border-radius: var(--borderRadius-md);
        margin-bottom: 1rem;
      }
      .exam-details div {
        margin: 0.25rem 0;
      }
      .instructions {
        margin-top: 1rem;
        padding: 0.5rem;
        background: var(--color-brand-light);
        border-radius: var(--borderRadius-md);
        font-size: 0.85rem;
      }
      .footer {
        margin-top: 2rem;
        padding-top: 1rem;
        border-top: 1px solid var(--color-divider);
        font-size: 0.8rem;
        color: var(--color-text-muted);
        text-align: center;
      }
    </style>
  </head>
  <body>
    <div class="container">
      ${vars.documentPrefix ? `
        <div class="branding">
          <div class="logo">${vars.documentPrefix.charAt(0)}</div>
          <div class="name">${vars.institutionName}</div>
        </div>
      ` : ''}
      <h1 class="title">EXAM TIME TABLE</h1>
      
      <div class="exam-details">
        <div><strong>Exam Date:</strong> ${vars.examDate}</div>
        <div><strong>Subject:</strong> ${vars.subject}</div>
        <div><strong>Paper Code:</strong> ${vars.paperCode}</div>
        <div><strong>Duration:</strong> ${vars.duration}</div>
        <div><strong>Total Students:</strong> ${vars.totalStudents}</div>
        <div><strong>Invigilators Required:</strong> ${vars.invigilatorsRequired}</div>
        <div><strong>Invigilators Assigned:</strong> ${vars.invigilatorsAssigned}</div>
      </div>
      
      ${vars.instructions.length > 0 ? `
        <div class="section">
          <div class="section-title">Instructions</div>
          <div class="instructions">
            ${vars.instructions.map((inst, i) => `<p>${i + 1}. ${inst}</p>`).join('')}
          </div>
        </div>
      ` : ''}
      
      <div class="footer">
        <p>Document ID: ${vars.documentId}</p>
        <p>Generated: ${new Date().toLocaleString()}</p>
        <p>Institute: ${vars.institutionName}</p>
      </div>
    </div>
  </body>
  </html>
`;

// ============================================================
// Export all templates and types
// ============================================================

export type {
  AgendaTemplateVars,
  MinutesTemplateVars,
  DutyOrderTemplateVars,
  PayslipTemplateVars,
  SalaryRegisterTemplateVars,
  ExamTimeTableTemplateVars,
};

export {
  agendaTemplate,
  minutesTemplate,
  dutyOrderTemplate,
  payslipTemplate,
  salaryRegisterTemplate,
  examTimeTableTemplate,
  
  badgeColors,
  badgeSizes,
  progressBarFormats,
  ratingFormats,
  currencyFormats,
  dateFormats,
};