// Sample documents for the demo workspace. Fictional text written for this demo; "Halden & Brook" and "Northwind Freight" are not real companies.
export const SEC_NAME = "Halden-Brook-Information-Security-Policy.md";
export const SEC_DOC = `# Halden & Brook Information Security Policy (sample document)

## Passwords and access
Every employee signs in with single sign-on and a hardware security key or authenticator app. Shared passwords are not allowed. Access to customer data is granted per project by the data owner and reviewed every 90 days. Contractors receive expiring accounts that end automatically after 60 days.

## Data classification
Data is classed as Public, Internal, Confidential or Restricted. Customer contracts and payroll records are Restricted and may only be stored in the approved document vault. Confidential files may be shared outside the company only with a signed non-disclosure agreement.

## Incident response
Suspected incidents must be reported to the security desk within one hour of discovery by email or the 24-hour hotline. The security lead opens an incident record, assigns a severity from 1 to 4 and notifies affected customers within 72 hours when personal data is involved. A written review is completed within 10 working days.

## Backups and retention
Production databases are backed up every night and kept for 35 days. Restore tests run each quarter. Customer data is deleted within 30 days after contract end unless the law requires longer retention. Email is retained for 3 years.

## Vendors
New vendors that handle Confidential or Restricted data need a security questionnaire and sign-off from the security lead before any data is shared. Existing vendors are re-assessed every 12 months.

## Acceptable use
Company laptops may not be used for crypto mining or for installing unlicensed software. Personal devices may read email but may not store Restricted files.
`;

export const MSA_NAME = "Northwind-Freight-Master-Services-Agreement.md";
export const MSA_DOC = `# Master Services Agreement: Halden & Brook and Northwind Freight (sample document)

## Term and renewal
This agreement starts on 1 February 2026 and runs for 24 months. It renews automatically for successive 12-month periods unless either party gives written notice of non-renewal at least 90 days before the end of the current term.

## Fees and payment
Halden & Brook pays Northwind Freight the monthly fees in each order form. Invoices are due within 45 days of receipt. Late payments accrue interest at 1.5 percent per month. Fees may increase once per year by no more than 4 percent, with 60 days notice.

## Service levels
Northwind Freight will deliver 98.5 percent on-time pickups each month. If the monthly figure falls below 95 percent, Halden & Brook receives a service credit of 5 percent of that month's fees. Credits are the only remedy for missed service levels except for repeated failure over three consecutive months.

## Liability
Each party's total liability under this agreement is capped at the fees paid in the 12 months before the claim. Neither party is liable for indirect or consequential losses. The cap does not apply to confidentiality breaches or to damage to goods caused by gross negligence.

## Termination
Either party may terminate for material breach that is not fixed within 30 days of written notice. Halden & Brook may terminate for convenience with 120 days notice and a fee equal to two months of average charges.

## Confidentiality and data
Both parties keep the other's confidential information secret for 5 years after the agreement ends. Northwind Freight acts as a data processor for shipment contact details and will delete them within 30 days after termination.

## Governing law
This agreement is governed by the laws of England and Wales. Disputes go first to a senior executive meeting, and then to the courts of London.
`;
