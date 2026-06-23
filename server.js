require("dotenv").config();
const express = require("express");
const nodemailer = require("nodemailer");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();
app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname, "public")));

const uploadDir = process.env.VERCEL ? path.join("/tmp", "uploads") : path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `resume_${Date.now()}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [".pdf", ".doc", ".docx"];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error("Only PDF, DOC, DOCX allowed"));
  }
});

const attemptedEmails = new Set();
const resumePaths = {};

// ─── EXPERT-LEVEL QUESTION BANK FOR QUALIFIED CAs ───
// 6 competency domains (including Automobile Industry & Case Law), 25 served per test, 30 min

const expertQuestions = [
  // ═══════════════════════════════════════════════════════════════
  // DOMAIN 1: ADVANCED FINANCIAL REPORTING & IND AS (10 questions)
  // ═══════════════════════════════════════════════════════════════
  { id: "X1", category: "Ind AS – Business Combinations", domain: "Advanced Financial Reporting",
    question: "Company P acquires 80% of Company S for Rs.240 Cr. Fair value of S's identifiable net assets: Rs.260 Cr. NCI is measured using the proportionate share method. Six months post-acquisition, P discovers a previously unrecognized contingent liability of Rs.15 Cr that existed at the acquisition date. Under Ind AS 103, the revised goodwill and the adjustment treatment are:",
    options: ["A) Goodwill revised from negative Rs.32 Cr to negative Rs.17 Cr — the contingent liability reduces the bargain purchase gain recognized in P&L by Rs.15 Cr retrospectively", "B) Goodwill revised from negative Rs.32 Cr to negative Rs.44 Cr — the contingent liability increases net assets acquired, further increasing the bargain purchase gain", "C) No revision — contingent liabilities discovered post-acquisition are recognized as current period expenses in the consolidated P&L regardless of their origin date", "D) Goodwill revised from Rs.32 Cr to Rs.47 Cr — the contingent liability is added to goodwill as a separate intangible asset within the measurement period"], correct: "A" },

  { id: "X2", category: "Ind AS – Revenue Recognition", domain: "Advanced Financial Reporting",
    question: "A SaaS company sells a 3-year license bundled with implementation services (6 months), 24/7 premium support, and annual upgrades. Total contract value: Rs.90 Lakhs. Standalone prices: License Rs.48L, Implementation Rs.18L, Support Rs.30L (Rs.10L/year), Upgrades Rs.12L (Rs.4L/year). Under Ind AS 115, the revenue allocated to the license component and its recognition pattern are:",
    options: ["A) Rs.40 Lakhs allocated to license, recognized at a point in time upon delivery since the customer obtains a right-to-use the software immediately on installation", "B) Rs.40 Lakhs allocated to license, recognized over 3 years as the customer simultaneously receives and consumes the benefits of the software access", "C) Rs.48 Lakhs allocated to license using standalone price without adjustment, recognized at a point in time since the license is distinct from other components", "D) Rs.90 Lakhs recognized entirely over 36 months since all components form a single combined performance obligation that cannot be separated"], correct: "A" },

  { id: "X3", category: "Ind AS – Financial Instruments", domain: "Advanced Financial Reporting",
    question: "A company issues Rs.100 Cr of 5-year convertible bonds at par (coupon 4%). Similar non-convertible bonds yield 8%. PV of bond cash flows at 8%: Rs.84 Cr. Under Ind AS 32, the equity component is Rs.16 Cr. In Year 2, the company modifies the conversion ratio to induce early conversion (incremental fair value of conversion option: Rs.5 Cr). The accounting treatment for the modification under Ind AS 32 and Ind AS 109 is:",
    options: ["A) Debit retained earnings Rs.5 Cr and credit equity Rs.5 Cr — the inducement is treated as a cost to equity holders for modifying the conversion terms", "B) Debit P&L Rs.5 Cr and credit equity Rs.5 Cr — the incremental fair value is an expense of the period since the modification benefits existing bondholders at the company's cost", "C) No accounting entry required — the modification only changes the conversion ratio, which is an equity instrument feature and equity instruments are not remeasured after initial recognition", "D) Debit financial liability Rs.5 Cr and credit P&L Rs.5 Cr — the modification reduces the liability component as more holders are now expected to convert to equity"], correct: "A" },

  { id: "X4", category: "Ind AS – Consolidation", domain: "Advanced Financial Reporting",
    question: "Company H holds 70% in Subsidiary S. S holds 60% in Sub-subsidiary T. T reports PAT of Rs.20 Cr. During the year, T sells goods to S at cost plus 25%; closing inventory of T's goods with S is Rs.10 Cr (at transfer price). The profit attributable to H from T (after eliminating unrealized profit) in consolidated financials is:",
    options: ["A) Rs.7.56 Cr — effective interest 42% applied to T's PAT less unrealized profit of Rs.2 Cr on the upstream transaction eliminated from T's profit", "B) Rs.8.40 Cr — effective interest 42% applied directly to T's PAT of Rs.20 Cr without adjustment for unrealized profit since the inventory is held by S, not H", "C) Rs.7.20 Cr — 60% of T's PAT of Rs.12 Cr (after full Rs.2 Cr elimination) attributed to S, then 70% of that attributed to H as the ultimate parent", "D) Rs.12.60 Cr — H's 70% share of T's full PAT since inter-company transactions are only eliminated at the first tier of consolidation between H and S"], correct: "A" },

  { id: "X5", category: "Ind AS – Impairment & CGU", domain: "Advanced Financial Reporting",
    question: "A CGU comprises: Goodwill Rs.30 Cr, Land Rs.80 Cr (fair value Rs.90 Cr), Building Rs.60 Cr (fair value Rs.45 Cr), Plant Rs.40 Cr, Intangible (brand) Rs.20 Cr. Recoverable amount of CGU: Rs.170 Cr. Total carrying amount: Rs.230 Cr. Under Ind AS 36, after allocating the impairment loss, the carrying amount of the Building is:",
    options: ["A) Rs.45 Cr — after goodwill is written off completely (Rs.30 Cr), the remaining Rs.30 Cr loss is allocated pro-rata but Building cannot go below its fair value of Rs.45 Cr", "B) Rs.48 Cr — remaining Rs.30 Cr loss after goodwill is allocated equally across the four remaining assets at Rs.7.5 Cr each", "C) Rs.50 Cr — remaining Rs.30 Cr loss is allocated pro-rata based on carrying amounts, so Building's share is Rs.10 Cr bringing it to Rs.50 Cr", "D) Rs.60 Cr — Building is not impaired because its individual fair value less cost to sell exceeds its carrying amount when assessed standalone"], correct: "A" },

  { id: "X6", category: "Ind AS – Leases", domain: "Advanced Financial Reporting",
    question: "A lessee has a 10-year lease with annual payments of Rs.15 Lakhs (paid in arrears). At the end of Year 5, the lease is modified to extend by 3 years (total 13 years) with revised annual payments of Rs.13 Lakhs for remaining 8 years. The lessee's incremental borrowing rate at modification is 9% (original rate was 8%). PV of Rs.13L annuity for 8 years at 9% = Rs.72.04L. The right-of-use asset at modification date is Rs.55L. Under Ind AS 116, the remeasurement adjustment is:",
    options: ["A) The lease liability is remeasured to Rs.72.04 Lakhs at the new rate of 9%; the difference between new liability and old liability adjusts the ROU asset, which becomes Rs.55L plus the liability adjustment", "B) The original discount rate of 8% is retained for remeasurement since the modification does not change the underlying lease classification from operating to finance", "C) The modification is treated as a new lease — the old ROU asset and liability are derecognized and a new ROU asset of Rs.72.04L and corresponding liability are recognized", "D) Only the change in cash flows (Rs.2L reduction × 5 remaining years = Rs.10L) is recognized as a gain in P&L, with no adjustment to the ROU asset or lease liability"], correct: "A" },

  { id: "X7", category: "Ind AS – Employee Benefits", domain: "Advanced Financial Reporting",
    question: "A company's defined benefit plan shows: Opening DBO Rs.500 Cr, Opening Plan Assets Rs.420 Cr. Current service cost Rs.35 Cr, interest cost on DBO (at 7.5% discount rate) Rs.37.5 Cr, expected return on plan assets (at 7.5%) Rs.31.5 Cr, actual return on plan assets Rs.38 Cr, actuarial loss on DBO Rs.12 Cr, contributions Rs.25 Cr, benefits paid Rs.30 Cr. Under Ind AS 19, the total charge to P&L and the remeasurement recognized in OCI respectively are:",
    options: ["A) P&L charge Rs.41 Cr (service cost Rs.35 Cr + net interest Rs.6 Cr) and OCI loss Rs.5.5 Cr (actuarial loss Rs.12 Cr less return difference Rs.6.5 Cr)", "B) P&L charge Rs.72.5 Cr (service cost + interest cost) and OCI gain Rs.26 Cr (actual return + actuarial items netted together)", "C) P&L charge Rs.35 Cr (service cost only) and OCI loss Rs.18.5 Cr (net interest + actuarial loss combined in OCI under the corridor approach)", "D) P&L charge Rs.47 Cr (service cost + full interest on DBO) and OCI credit Rs.6.5 Cr (excess actual return over expected return on plan assets only)"], correct: "A" },

  { id: "X8", category: "Ind AS – Deferred Tax", domain: "Advanced Financial Reporting",
    question: "Company X has book profit of Rs.50 Cr and taxable income of Rs.35 Cr. Differences: Depreciation timing difference Rs.8 Cr (taxable temporary), Provision for warranties Rs.5 Cr (deductible temporary), Goodwill amortized in books Rs.3 Cr (no tax deduction — permanent), Unrealized gain on FVOCI investments Rs.4 Cr. Tax rate 25.17%. Under Ind AS 12, the deferred tax liability and deferred tax asset (net) recognized are:",
    options: ["A) DTL Rs.2.01 Cr (on depreciation timing difference) and DTA Rs.1.26 Cr (on warranty provision); the FVOCI gain creates a DTL of Rs.1.01 Cr recognized in OCI, not P&L; goodwill difference creates no deferred tax", "B) Net DTL Rs.3.78 Cr — computed on the full Rs.15 Cr difference between book and taxable income at 25.17% including the goodwill timing difference", "C) DTL Rs.3.02 Cr (on depreciation + FVOCI) and DTA Rs.1.26 Cr (on warranty) — all recognized through P&L since deferred tax is always a P&L item", "D) No deferred tax recognition required since the company has both taxable and deductible temporary differences that net off against each other"], correct: "A" },

  { id: "X9", category: "Ind AS – Hedge Accounting", domain: "Advanced Financial Reporting",
    question: "A company designates a USD borrowing of $10M as a hedge of a highly probable export forecast sale of $10M (cash flow hedge). Spot rate at inception: Rs.83. At reporting date: spot Rs.85, forward Rs.86. The export sale occurs next quarter at spot Rs.87. Under Ind AS 109, the cash flow hedge reserve balance at reporting date and the reclassification to P&L when the sale occurs are:",
    options: ["A) OCI credit of Rs.2 Cr at reporting date (Rs.85-83 × $10M gain on borrowing hedging the forecast sale); reclassified from OCI to revenue when the export sale is recognized, adjusting the effective selling price", "B) OCI debit of Rs.2 Cr at reporting date; when the sale occurs, the Rs.4 Cr cumulative gain (Rs.87-83) is recognized entirely in P&L with no OCI reclassification", "C) No OCI entry — the borrowing is a financial liability measured at amortized cost, so exchange differences go directly to P&L regardless of hedge designation", "D) OCI credit of Rs.3 Cr at reporting date (using forward rate Rs.86-83); reclassified to cost of goods sold when the hedged item affects profit or loss"], correct: "A" },

  { id: "X10", category: "Ind AS – Related Party & Disclosures", domain: "Advanced Financial Reporting",
    question: "Company A (listed) provides an interest-free loan of Rs.50 Cr to its wholly-owned subsidiary B for 3 years. Market rate for similar intercompany loans: 10%. PV of Rs.50 Cr at 10% for 3 years: Rs.37.57 Cr. Under Ind AS 24 and Ind AS 109, the accounting in A's standalone financial statements is:",
    options: ["A) Recognize loan receivable at fair value Rs.37.57 Cr, the difference of Rs.12.43 Cr as additional investment in subsidiary; recognize unwinding of discount as interest income over 3 years", "B) Recognize loan receivable at Rs.50 Cr (face value) with no fair value adjustment since intercompany loans between parent and wholly-owned subsidiary are exempt from Ind AS 109 fair value requirements", "C) Recognize loan receivable at Rs.37.57 Cr, the difference of Rs.12.43 Cr as a deemed dividend distribution charged to retained earnings of Company A", "D) Recognize loan receivable at Rs.50 Cr and disclose the interest-free nature as a related party transaction only in the notes — no balance sheet adjustment required"], correct: "A" },

  // ═══════════════════════════════════════════════════════════════
  // DOMAIN 2: COMPLEX TAXATION & TRANSFER PRICING (10 questions)
  // ═══════════════════════════════════════════════════════════════
  { id: "X11", category: "Transfer Pricing", domain: "Complex Taxation",
    question: "Indian Co. (manufacturer, OP/OC 18%) provides contract R&D services to its US parent at cost plus 12%. Comparable companies' OP/OC range: 15%-22% (median 18%). The AO applies TNMM and proposes an adjustment. Additionally, Indian Co. pays Rs.8 Cr royalty (3% of revenue Rs.267 Cr) to the parent for brand usage — comparables show 1-1.5% is arm's length. The total transfer pricing adjustment (assuming full-year transactions) is approximately:",
    options: ["A) Approximately Rs.20 Cr — comprising roughly Rs.16 Cr on R&D services (margin uplift from 12% to 18%) plus Rs.4 Cr on excess royalty (reducing from 3% to 1.5% of revenue)", "B) Approximately Rs.8 Cr — only the royalty excess, since the R&D margin at 12% falls within an acceptable range for low-risk contract service providers", "C) Approximately Rs.40 Cr — the AO applies the upper quartile 22% margin for R&D adjustment plus disallows the entire Rs.8 Cr royalty as not arm's length", "D) No adjustment — since the aggregate transactions are within 5% of the arm's length price, the tolerance range under the Safe Harbour Rules applies"], correct: "A" },

  { id: "X12", category: "International Taxation", domain: "Complex Taxation",
    question: "A US-based technology company provides cloud hosting services to Indian customers through servers located in Singapore. It has no employees, office, or fixed place of business in India. Indian customers pay Rs.50 Cr annually. Under the India-US DTAA and Section 9(1)(vi)/(vii) as amended by the Equalisation Levy provisions, the tax implications in India are:",
    options: ["A) Equalisation Levy at 6% on Rs.50 Cr = Rs.3 Cr, since the US company is a non-resident e-commerce operator providing digital services to Indian residents; no PE exists and DTAA does not override the EL", "B) TDS at 10% under Section 195 as royalty/FTS since cloud hosting constitutes 'use of equipment' which is deemed royalty under the India-US DTAA", "C) No tax in India — the US company has no PE in India and cloud services are neither royalty nor FTS under the DTAA; the Equalisation Levy was repealed effective 2025", "D) Withholding tax at 2% under Section 194O since the transaction is between an Indian buyer and a non-resident seller facilitated through a digital platform"], correct: "A" },

  { id: "X13", category: "GST – Advanced", domain: "Complex Taxation",
    question: "A company (annual turnover Rs.500 Cr) has common ITC of Rs.10 Cr attributable to both taxable supplies (Rs.400 Cr) and exempt supplies (Rs.100 Cr, including trading in securities of Rs.60 Cr). Under Rule 42/43 and the valuation of exempt supplies for ITC reversal, the ITC reversal amount is:",
    options: ["A) Rs.1.54 Cr — securities trading is valued at 1% of sale value (not full value) for ITC reversal computation, reducing the effective exempt turnover ratio significantly from the apparent 20%", "B) Rs.2.00 Cr — Rs.10 Cr × (Rs.100 Cr / Rs.500 Cr) using the full value of exempt supplies including securities trading at face value", "C) Rs.0.80 Cr — only the non-securities exempt supplies (Rs.40 Cr) are considered since securities trading is completely excluded from ITC reversal calculations", "D) Rs.2.50 Cr — the ITC reversal is computed on exempt supplies plus non-business use, and securities trading is valued at gross sale proceeds including gains"], correct: "A" },

  { id: "X14", category: "Income Tax – Assessment", domain: "Complex Taxation",
    question: "During a scrutiny assessment of a closely-held company, the AO discovers: (i) Cash credits of Rs.2 Cr under Section 68 — the company claims they are share premium from 4 investors, (ii) Commission payments of Rs.50L to 'consultants' with no evidence of services rendered (Section 69C), (iii) Unsecured loans of Rs.1.5 Cr from entities whose creditworthiness is not established. If the company fails to prove the genuineness and creditworthiness for all three, the total addition to income and the tax rate applicable under the special provisions are:",
    options: ["A) Total addition Rs.4 Cr (Rs.2 Cr + Rs.50L + Rs.1.5 Cr); cash credits and unexplained expenditure taxed at 60% plus surcharge and cess under Section 115BBE — approximately Rs.2.50 Cr additional tax", "B) Total addition Rs.4 Cr taxed at the regular corporate rate of 25.17% — Section 115BBE applies only to undisclosed income found during search operations", "C) Addition of Rs.2 Cr only (Section 68); the Rs.50L commission is a business expense allowed under Section 37(1) and the unsecured loans are not income but liabilities", "D) Total addition Rs.4 Cr with 200% penalty under Section 271AAC on each item plus prosecution proceedings under Section 276C automatically initiated"], correct: "A" },

  { id: "X15", category: "GAAR & Anti-Avoidance", domain: "Complex Taxation",
    question: "A Mauritius-based holding company (with substance — 5 employees, own office, board meetings in Mauritius) invested Rs.200 Cr in an Indian company in 2015 and exits in 2025 at Rs.500 Cr. Under the India-Mauritius DTAA (post-2017 amendment), the pre-April 2017 investment grandfathering provisions, and GAAR (effective 2017), the tax treatment of the Rs.300 Cr capital gain is:",
    options: ["A) Tax exempt in India for investments made before 01-Apr-2017, as the grandfathering clause protects pre-amendment investments from the new Article 13 provisions; GAAR can still apply but must meet the 'main purpose' test against a company with genuine substance", "B) Fully taxable at 10% in India under the amended DTAA since GAAR overrides all DTAA benefits including grandfathering for investments exceeding Rs.100 Cr", "C) 50% taxable at concessional rate — the grandfathering applies only to the first Rs.100 Cr of gains, with the balance taxed at 10% under the amended DTAA provisions", "D) Fully exempt — Mauritius company has genuine substance and GAAR cannot be invoked against any Mauritius resident company that passes the Limitation of Benefits test"], correct: "A" },

  { id: "X16", category: "GST – Litigation", domain: "Complex Taxation",
    question: "A company received a show cause notice demanding Rs.5 Cr GST on 'corporate guarantee' provided to its subsidiary (deemed supply under Schedule I). The company argues the guarantee is without consideration and falls outside the scope of supply. The matter is now before the Appellate Authority. Under Rule 28 and recent CBIC circulars on corporate guarantees, the strongest technical defense is:",
    options: ["A) Post-2023 CBIC notification specifically values corporate guarantees at 1% of the guarantee amount per annum (or actual consideration, whichever is higher) — argue the demand should be recalculated on this basis, reducing the liability to approximately Rs.50L from Rs.5 Cr", "B) Corporate guarantees between related parties are completely exempt from GST since they are financial transactions excluded under Schedule III as transactions in money", "C) The guarantee constitutes an 'actionable claim' which is excluded from the definition of goods and services under Section 2(52) and Section 2(102) of the CGST Act", "D) File a writ petition in the High Court challenging the constitutional validity of taxing corporate guarantees since the GST Council never specifically approved this levy"], correct: "A" },

  { id: "X17", category: "Income Tax – MAT & Tax Credits", domain: "Complex Taxation",
    question: "Company X has: Book profit (Section 115JB) Rs.100 Cr, Normal taxable income Rs.60 Cr. MAT rate (including surcharge + cess): 17.472%. Normal tax rate: 25.168%. Opening MAT credit: Rs.8 Cr (from prior years). The tax payable for the current year, MAT credit utilized, and closing MAT credit balance are:",
    options: ["A) Tax payable Rs.17.47 Cr (MAT applies as it exceeds normal tax of Rs.15.10 Cr); MAT credit of Rs.2.37 Cr generated (Rs.17.47 - Rs.15.10); closing MAT credit Rs.10.37 Cr (opening Rs.8 Cr + new Rs.2.37 Cr)", "B) Tax payable Rs.15.10 Cr (normal provisions); MAT credit of Rs.8 Cr fully utilized reducing cash tax to Rs.7.10 Cr; closing MAT credit nil", "C) Tax payable Rs.17.47 Cr (MAT); no MAT credit generated since the company is already in MAT position — credit arises only in normal provision years", "D) Tax payable Rs.25.17 Cr (normal provisions on book profit of Rs.100 Cr); opening MAT credit of Rs.8 Cr applied reducing to Rs.17.17 Cr"], correct: "A" },

  { id: "X18", category: "Transfer Pricing – BEPS", domain: "Complex Taxation",
    question: "An Indian subsidiary of a German MNC pays management fees of Rs.25 Cr (5% of turnover) to the parent company. The TPO requests: (i) evidence that services were actually rendered (benefit test), (ii) benchmark analysis, (iii) allocation key justification. Indian Co. provides only an intercompany agreement and group-level cost pool allocation. No specific benefit evidence or comparables. The most likely TPO adjustment under BEPS Action 10 guidelines and Indian TP regulations is:",
    options: ["A) Full disallowance of Rs.25 Cr — without evidence of specific benefit received, the services are treated as shareholder activities or duplicative services; the Indian subsidiary bears the burden of proving the benefit test under Section 92C", "B) Partial allowance of Rs.12.5 Cr (50% disallowance) — the TPO typically allows a portion of management fees recognizing that some group services provide indirect benefit", "C) Adjustment to Rs.5 Cr (1% of turnover) — the TPO applies a safe harbour benchmark for management service fees as per CBDT notification", "D) No adjustment — an intercompany agreement coupled with the cost pool allocation method is sufficient documentation under the Indian Transfer Pricing rules"], correct: "A" },

  { id: "X19", category: "Income Tax – Capital Gains", domain: "Complex Taxation",
    question: "Mr. Mehta (resident) holds 10% equity in a startup recognized under Section 80-IAC. He acquired shares in 2020 at Rs.10 per share (10,000 shares = Rs.1L). In 2025, he receives a buyback offer at Rs.500 per share (total Rs.50L). Alternatively, he can sell on recognized stock exchange where shares are listed (CMP Rs.480). Under Section 115QA (buyback tax) and Section 112A (LTCG), the tax-efficient route and its tax impact are:",
    options: ["A) Stock exchange sale is more tax-efficient — LTCG of Rs.47L (Rs.48L - Rs.1L) less Rs.1.25L exemption = Rs.45.75L taxable at 12.5% = Rs.5.72L tax; buyback would attract 23.296% tax on distributed income of Rs.49L = Rs.11.42L at company level", "B) Buyback is more tax-efficient — the buyback tax at 20% on Rs.49L = Rs.9.8L is borne by the company, and Mr. Mehta receives Rs.50L tax-free in his hands under Section 10(34A)", "C) Both routes result in identical tax impact since the Finance Act 2024 aligned buyback tax treatment with capital gains treatment for all transactions", "D) Neither route attracts tax since gains from recognized startups under Section 80-IAC are fully exempt from capital gains tax for the first 10 years"], correct: "A" },

  { id: "X20", category: "GST – Input Tax Credit", domain: "Complex Taxation",
    question: "A real estate developer executes a project with: (i) Commercial shops (Rs.100 Cr, 18% GST), (ii) Affordable housing (Rs.80 Cr, 1% GST without ITC), (iii) Premium apartments (Rs.120 Cr, 5% GST without ITC). Total common ITC on construction inputs: Rs.15 Cr. Under the modified Rule 42/43 for real estate and RREP provisions, the eligible ITC and the reversal amount are:",
    options: ["A) Eligible ITC approximately Rs.5 Cr (attributed to commercial shops only); ITC of Rs.10 Cr reversed proportionally for affordable and premium segments where ITC benefit is not available under the concessional rate scheme", "B) Full Rs.15 Cr ITC is eligible since the developer has opted for the normal 12% GST rate for residential units where ITC is available as an input", "C) No ITC eligible — real estate developers under the new scheme (1%/5%) must reverse 100% of common ITC regardless of having commercial components in the same project", "D) ITC of Rs.7.5 Cr eligible — computed as 50% of total since two out of three segments are residential and one is commercial, using a simple ratio method"], correct: "A" },

  // ═══════════════════════════════════════════════════════════════
  // DOMAIN 3: AUDIT, RISK & FORENSIC ANALYSIS (10 questions)
  // ═══════════════════════════════════════════════════════════════
  { id: "X21", category: "Statutory Audit – Complex", domain: "Audit & Risk",
    question: "You are the statutory auditor of a listed company (revenue Rs.800 Cr). During the audit, you discover: (i) A previously undisclosed loan of Rs.45 Cr to a director's son's company — not reported as RPT, (ii) Management has classified Rs.20 Cr of operating expenses as 'exceptional items' to inflate EBITDA, (iii) Going concern doubt — the company has negative working capital of Rs.60 Cr and defaulted on two bank covenants. Under SA 570, SA 700-706, and CARO 2020, the appropriate audit report response is:",
    options: ["A) Qualified opinion for the RPT non-disclosure and misclassification (material but not pervasive), separate Emphasis of Matter for going concern, CARO reporting under clause (ii)(b) for unreported RPT loans, and Key Audit Matter for each significant issue", "B) Adverse opinion — the combined effect of three material issues is pervasive, making the financial statements as a whole unreliable and fundamentally misleading to users", "C) Disclaimer of opinion — the volume of issues discovered suggests management has limited the scope of audit by withholding information about related party transactions and financial position", "D) Unmodified opinion with three Emphasis of Matter paragraphs — none of the individual issues are material enough to warrant qualification when assessed separately"], correct: "A" },

  { id: "X22", category: "Forensic Audit", domain: "Audit & Risk",
    question: "During a forensic investigation of a manufacturing company, you find: Revenue jumped 40% in Q4 (vs. 8% in Q1-Q3 combined), Top 5 new customers (Rs.30 Cr revenue) share the same registered address, Credit notes of Rs.8 Cr issued in April-May for Q4 sales, Channel inventory at distributors is 4x normal. Benford's Law analysis on Q4 invoices shows digit distribution anomalies in the hundreds place. The forensic conclusion and recommended next steps are:",
    options: ["A) Strong indicators of revenue inflation through channel stuffing and fictitious customers — recommend: verify customer existence physically, trace cash flows for the 5 common-address customers, analyze reversals/credit notes pattern, and quantify the potential overstatement for the Audit Committee", "B) The Q4 spike is likely genuine seasonal demand — manufacturing companies commonly have strong Q4 performance due to year-end procurement by government and institutional buyers", "C) Benford's Law anomalies alone are insufficient for forensic conclusions — recommend continuing normal audit procedures with expanded sampling in Q4 sales transactions only", "D) Report the findings directly to SEBI and stock exchanges before informing the Audit Committee since this constitutes potential securities fraud requiring immediate regulatory notification"], correct: "A" },

  { id: "X23", category: "Internal Audit & Controls", domain: "Audit & Risk",
    question: "As the internal auditor of a financial services company (AUM Rs.5,000 Cr), you are assessing the ICFR framework. You discover: (i) The CFO has system access to both initiate and approve journal entries above Rs.1 Cr, (ii) Bank reconciliation is prepared and reviewed by the same person, (iii) Master data changes (vendor bank details) require only one-level approval, (iv) No automated controls for duplicate payment detection. Under COSO 2013 framework, the risk rating and remediation priority are:",
    options: ["A) All four are significant deficiencies; items (i) and (iii) are potential material weaknesses due to fraud risk — CFO override of SOD is a 'tone at the top' concern and vendor master manipulation is a classic fraud vector; immediate remediation required with interim manual compensating controls", "B) Items (i) and (ii) are control deficiencies; items (iii) and (iv) are operational inefficiencies — only SOD violations constitute ICFR-relevant deficiencies under the COSO framework", "C) All four are minor control deficiencies that should be addressed in the next annual control assessment cycle — financial services companies commonly have these gaps due to lean team structures", "D) Only item (i) is a material weakness; the other three are industry-standard practices that do not require remediation for ICFR compliance purposes"], correct: "A" },

  { id: "X24", category: "CARO Reporting", domain: "Audit & Risk",
    question: "During the statutory audit for CARO 2020 reporting, you find: (i) The company granted unsecured loans of Rs.15 Cr to 3 private companies in which directors are interested — no terms documented, no interest charged, (ii) Rs.4 Cr of these loans are overdue by 18 months, (iii) The company has not filed quarterly returns with Registrar of Companies for 2 consecutive quarters. Under CARO 2020 clauses, the reporting requirements are:",
    options: ["A) Report under clause (iii)(a) for loans to related parties without terms/interest, clause (iii)(e) for overdue loans with adverse comment on recoverability, and clause (xiv) for non-compliance with Section 137 (ROC filings) — each requires specific quantification and cross-reference to notes", "B) Report only under clause (iii)(a) — the overdue and ROC filing matters are disclosed in notes to accounts and do not require separate CARO reporting by the auditor", "C) Report all three matters under a single consolidated paragraph in the CARO report citing 'related party governance concerns' without separate clause-wise breakup", "D) No CARO reporting required for items (i) and (ii) if the company has adequate provision — CARO only requires reporting of loans where provision is less than 50% of the outstanding amount"], correct: "A" },

  { id: "X25", category: "Due Diligence", domain: "Audit & Risk",
    question: "You are conducting financial due diligence for a PE fund acquiring a 35% stake in a pharma company (deal value Rs.300 Cr). You discover: (i) Rs.40 Cr in R&D expenses capitalized as intangible assets with uncertain commercial viability, (ii) Pending patent litigation with potential damages of Rs.60 Cr (company's view: remote), (iii) Key man dependency — the promoter-CEO personally holds all regulatory licenses, (iv) EBITDA was adjusted upward by Rs.15 Cr by adding back 'one-time' restructuring charges that have recurred in 3 of the last 5 years. The most critical finding for deal valuation and structuring is:",
    options: ["A) Item (iv) is most critical — recurring 'one-time' charges artificially inflate adjusted EBITDA by Rs.15 Cr, which at an assumed 15x EV/EBITDA multiple means the valuation is overstated by Rs.225 Cr; recommend normalizing EBITDA and renegotiating the deal price with an indemnity for items (i)-(iii)", "B) Item (ii) is most critical — the Rs.60 Cr patent litigation could crystallize and wipe out 20% of the deal value; the company's 'remote' classification should be challenged with independent legal opinion", "C) Item (iii) is most critical — key man risk means the company's licenses and regulatory approvals could be at risk if the promoter exits; the deal should include a lock-in clause and license transfer mechanism", "D) All four findings are equally critical and the PE fund should reconsider the entire investment thesis since the combined risk exposure exceeds the proposed investment amount"], correct: "A" },

  { id: "X26", category: "Risk Assessment", domain: "Audit & Risk",
    question: "A company reports: 3-year CAGR Revenue 35%, CAGR EBITDA 15%, CAGR Receivables 65%, Cash conversion cycle increased from 45 to 120 days, Top 3 customers account for 70% of revenue (up from 40%), Auditor's report has an EOM on going concern for the first time. Under SA 315 (Revised), the risk assessment and planned audit response should be:",
    options: ["A) Revenue recognition is a significant risk — receivables growing 2x faster than revenue with concentration in 3 customers suggests possible fictitious revenue or aggressive recognition; plan expanded substantive procedures including third-party confirmations, cut-off testing, and cash flow analysis on top customers", "B) Moderate risk — the revenue-receivable gap is explained by industry-standard credit terms for large customers who typically take longer to pay; standard audit procedures are sufficient", "C) Low risk with EOM caveat — the going concern EOM already addresses the working capital deterioration, so no additional risk-based procedures are required for revenue testing", "D) The risk is in cash management, not revenue — recommend enhancing controls around cash flow forecasting and working capital management without modifying the revenue audit approach"], correct: "A" },

  { id: "X27", category: "Standards on Auditing", domain: "Audit & Risk",
    question: "During the audit of a bank (total advances Rs.10,000 Cr), you identify: (i) NPA classification for 3 corporate accounts (Rs.200 Cr total) appears delayed by 2 quarters based on your analysis, (ii) Provision on restructured loans (Rs.500 Cr portfolio) is at 5% vs. RBI-required 15% for specific categories, (iii) The bank's internal rating model has not been validated for 3 years. The aggregate financial impact and your audit approach under SA 540 (Revised) for accounting estimates are:",
    options: ["A) Potential understatement of provisions approximately Rs.50 Cr+ (NPA timing + restructured portfolio under-provisioning); challenge management's estimates using independent data, engage credit risk specialists, and if uncorrected, qualify the opinion for material misstatement in loan loss provisions", "B) Rs.200 Cr full provision required on delayed NPA accounts; restructured loan provisioning is a policy choice within RBI guidelines and not an audit matter requiring qualification", "C) No quantifiable impact since NPA classification is management's judgment based on internal information not available to the auditor — issue a disclaimer due to scope limitation", "D) Approximately Rs.10 Cr impact (5% × Rs.200 Cr NPA timing difference only); restructured loan provisioning is an RBI compliance matter outside the scope of the statutory audit"], correct: "A" },

  { id: "X28", category: "Tax Audit", domain: "Audit & Risk",
    question: "While conducting the tax audit of a professional services firm (receipts Rs.3.5 Cr), you discover: (i) The firm has not maintained books of accounts as required under Section 44AA, (ii) Rs.25 Lakhs paid in cash to a single party on one day (violating Section 40A(3)), (iii) TDS of Rs.8 Lakhs deducted but not deposited before the due date of filing the return (Section 40(a)(ia)), (iv) Partners withdrew Rs.60 Lakhs but interest on capital at 15% was paid (exceeding the 12% limit under Section 40(b)). Your Form 3CD reporting and quantification of disallowances are:",
    options: ["A) Report all four in relevant clauses: (i) adverse remark on non-maintenance of books under clause 11, (ii) disallowance of Rs.25L under clause 21(d)(ii), (iii) disallowance of Rs.8L TDS under clause 21(b), (iv) disallowance of interest exceeding 12% under clause 21(e) — each with specific computation and cross-reference", "B) Report only items (ii) and (iv) since items (i) and (iii) are procedural non-compliances that do not require specific disallowance computation in the tax audit report", "C) Issue a qualified tax audit report covering all four items under a single consolidated remark — individual clause-wise reporting is not mandatory for tax audits", "D) Report items (ii) through (iv) but not item (i) since the non-maintenance of books is a penalty matter under Section 271A and not a reporting requirement in Form 3CD"], correct: "A" },

  { id: "X29", category: "Audit – Group & Consolidation", domain: "Audit & Risk",
    question: "You are the principal auditor of a group with 15 subsidiaries (8 Indian, 7 overseas). Component auditors audit 12 subsidiaries. Three subsidiaries (combined revenue Rs.250 Cr out of group revenue Rs.2,000 Cr) are in jurisdictions where you cannot access the component auditor's working papers due to local regulations. Under SA 600 and the Companies Act 2013, your approach to the consolidated financial statements audit is:",
    options: ["A) Perform alternative procedures: review component auditors' summary memoranda, issue specific instructions on risk areas, conduct management-level analytical procedures for restricted subsidiaries; if sufficient evidence is not obtainable, modify the opinion with reference to the scope limitation for those components", "B) Accept the component auditors' reports at face value — SA 600 allows the principal auditor to rely entirely on component auditors for subsidiaries contributing less than 15% of group revenue", "C) Refuse to sign the consolidated financial statements — if working paper access is restricted for any component, the principal auditor cannot form an opinion on the consolidated financials", "D) Issue an unmodified opinion but add a disclaimer paragraph stating that the audit of 3 subsidiaries was conducted by other auditors whose work could not be independently verified"], correct: "A" },

  { id: "X30", category: "Ethics & Independence", domain: "Audit & Risk",
    question: "Your CA firm has been the statutory auditor of Company X (listed, market cap Rs.2,000 Cr) for 8 years. The firm also provides: (i) tax advisory services (fee Rs.15L), (ii) internal audit of a subsidiary (fee Rs.8L), (iii) a partner's spouse holds 500 shares of Company X (market value Rs.2.5L). Under the Companies Act 2013 Section 144, ICAI Code of Ethics, and SEBI LODR, the independence threats and required actions are:",
    options: ["A) All three create independence concerns: (ii) is prohibited under Section 144 (no internal audit for same group), (iii) partner's spouse holding is a direct financial interest violation; (i) is permissible but the total non-audit fee must not exceed the audit fee — immediate remediation required for (ii) and (iii)", "B) Only item (ii) is problematic — tax advisory and spouse shareholding below Rs.5L are explicitly permitted under the safe harbour provisions of the ICAI Code of Ethics", "C) All three are permissible — the Company Act only restricts the same person from performing both statutory and internal audit, and spouse shareholding is exempt from the 'interested' definition", "D) The firm must resign from the statutory audit immediately since any combination of two or more independence threats triggers mandatory rotation under Section 139(2)"], correct: "A" },

  // ═══════════════════════════════════════════════════════════════
  // DOMAIN 4: STRATEGIC ADVISORY & BUSINESS ACUMEN (8 questions)
  // ═══════════════════════════════════════════════════════════════
  { id: "X31", category: "Valuation", domain: "Strategic Advisory",
    question: "You are valuing a mid-size NBFC for a PE transaction. Key metrics: Net Interest Income Rs.120 Cr, PAT Rs.45 Cr, Book Value Rs.300 Cr, AUM Rs.2,000 Cr, Gross NPA 4.5%, CRAR 18%. Comparable listed NBFCs trade at 1.8-2.5x P/BV and 12-18x P/E. However, this NBFC's cost of funds is 150bps higher than peers and its NPA recognition is one quarter delayed compared to RBI norms. The most defensible valuation approach and range are:",
    options: ["A) Adjusted P/BV method: apply a discount of 15-20% to peer multiple for higher cost of funds and NPA recognition delay — adjusted book value after additional provisions of Rs.15 Cr (for delayed NPA) gives range of Rs.430-520 Cr, or 1.5-1.8x adjusted P/BV", "B) Simple P/E method: 15x P/E on reported PAT of Rs.45 Cr = Rs.675 Cr — no adjustment needed since P/E already reflects all balance sheet risks through the earnings number", "C) DCF method using 5-year projections at 25% AUM growth — Rs.900 Cr valuation since growth-stage NBFCs should be valued on forward earnings, not current multiples", "D) AUM-based valuation at 5% of AUM = Rs.100 Cr — this is the standard acquisition metric for NBFCs in the mid-size segment used by PE funds"], correct: "A" },

  { id: "X32", category: "Restructuring", domain: "Strategic Advisory",
    question: "A manufacturing company (revenue Rs.500 Cr, EBITDA Rs.40 Cr, debt Rs.350 Cr, interest cost Rs.42 Cr) approaches you for restructuring advice. The company has negative free cash flow, DSCR of 0.7x, and two NCD maturities of Rs.60 Cr each in the next 12 months. Promoter's personal assets: Rs.80 Cr. The most viable restructuring strategy considering all stakeholder interests is:",
    options: ["A) Propose a resolution plan under the RBI June 7 circular framework: convert Rs.100 Cr debt to equity (reducing D/E), extend remaining debt tenure by 3 years with a 2-year moratorium, bring in a strategic investor for Rs.75 Cr against preferential allotment, and use promoter assets as additional security", "B) File for voluntary insolvency under IBC Section 10 since the company is clearly unable to service its debt — this gives the best outcome for all stakeholders through a CIRP process", "C) Advise the promoter to infuse Rs.80 Cr of personal assets as equity and renegotiate bank terms — debt-to-equity conversion dilutes promoters and should be avoided at all costs", "D) Recommend an asset sale of non-core divisions for Rs.120 Cr to repay the NCD maturities, then focus on operational turnaround of the core business to improve EBITDA margins"], correct: "A" },

  { id: "X33", category: "M&A Advisory", domain: "Strategic Advisory",
    question: "Your client (Indian listed pharma company, EV Rs.2,000 Cr) wants to acquire a US-based generic drug manufacturer (revenue $30M, EBITDA $5M, EV demanded $75M at 15x EV/EBITDA). The target has ANDA approvals for 15 drugs and a manufacturing facility requiring Rs.30 Cr upgradation to meet US FDA standards. Your advisory on deal structuring should address:",
    options: ["A) The 15x multiple is aggressive for a generic manufacturer — negotiate to 10-12x based on FDA compliance risk, propose earnout of 20-30% linked to FDA approval retention, structure as LBO with target's cash flows servicing acquisition debt, and secure representation warranties on ANDA validity with escrow mechanism", "B) Accept 15x EV/EBITDA — it is standard for US pharma companies with ANDA portfolio; structure as all-cash acquisition funded through a rights issue to avoid leverage", "C) Walk away from the deal — 15x EV/EBITDA plus Rs.30 Cr upgradation makes the effective multiple 18x which is too expensive for a generic drug manufacturer in the current market", "D) Counter at 8x EV/EBITDA ($40M) and refuse to go above $50M — any premium above 10x requires the target to demonstrate 3 years of audited financials under Indian GAAP"], correct: "A" },

  { id: "X34", category: "Corporate Governance", domain: "Strategic Advisory",
    question: "A promoter-managed listed company (market cap Rs.1,500 Cr) wants to: (i) grant ESOPs worth Rs.50 Cr to promoter's children who are KMPs, (ii) purchase promoter's personal property at Rs.80 Cr (market value Rs.60 Cr per independent valuation), (iii) provide a Rs.100 Cr corporate guarantee for a promoter group entity. Under SEBI LODR, Companies Act 2013 Section 188/184, and corporate governance best practices, the compliance framework and your advisory are:",
    options: ["A) Item (i) requires prior shareholder approval with promoter group excluded from voting; item (ii) is an RPT requiring audit committee approval and special resolution with independent valuation suggesting a Rs.20 Cr overvaluation that must be disclosed; item (iii) requires audit committee, board, and shareholder approval per the RPT framework with full disclosure of the guarantee beneficiary", "B) All three are standard corporate actions requiring only board resolution and audit committee ratification — shareholder approval is needed only when RPTs exceed 10% of annual turnover", "C) Items (i) and (ii) are permissible with board approval; item (iii) requires only a special resolution since corporate guarantees for group entities are explicitly permitted under Section 186", "D) All three transactions should be blocked — they constitute tunneling of value from the listed company to promoter family interests and violate the fiduciary duty provisions"], correct: "A" },

  { id: "X35", category: "Working Capital & Treasury", domain: "Strategic Advisory",
    question: "A textile exporter (revenue Rs.200 Cr, 70% exports) has: Debtors outstanding 90 days (industry: 60 days), inventory 75 days (industry: 45 days), creditors 30 days. Working capital loan: Rs.60 Cr at 11%. The company's CFO asks you to advise on reducing working capital requirement by Rs.20 Cr. Your recommendation is:",
    options: ["A) Multi-pronged approach: (i) Factor export receivables through EXIM bank/forfaiting to release Rs.12 Cr (reducing DSO from 90 to 60 days), (ii) implement JIT for raw materials and reduce finished goods buffer to free Rs.8 Cr (reducing DIO from 75 to 55 days), (iii) negotiate 60-day creditor terms for key suppliers — net saving of Rs.2.2 Cr annually in interest costs", "B) Simply convert the working capital loan to a term loan at lower interest rate — this doesn't reduce the requirement but saves Rs.0.6 Cr annually in interest differential", "C) Delay creditor payments to 90 days to match debtor days — this alone frees Rs.11 Cr and reduces the working capital gap without any changes to receivables or inventory management", "D) Raise equity of Rs.20 Cr through a rights issue to replace the working capital loan entirely — this is the most sustainable solution for a growing export business"], correct: "A" },

  { id: "X36", category: "Startup & Fund Raising", domain: "Strategic Advisory",
    question: "A Series A startup (SaaS, ARR Rs.5 Cr, growing 100% YoY, burning Rs.2 Cr/month, 12 months runway) approaches you for fundraising advisory. They have a term sheet from a VC offering Rs.30 Cr at Rs.100 Cr pre-money valuation with: 1x participating liquidation preference, full ratchet anti-dilution, board seat, and founder vesting reset. Your advisory on the term sheet and negotiation strategy is:",
    options: ["A) The 20x ARR valuation is fair but the terms are aggressive — negotiate: convert participating to non-participating liquidation preference (saves founders Rs.3-5 Cr in moderate exit scenario), replace full ratchet with weighted average anti-dilution, resist vesting reset, and counter with observer seat instead of board seat for Series A", "B) Accept the term sheet as-is — at 100% YoY growth, the company will quickly outgrow these protections, and pushing back on investor-friendly terms risks losing the deal entirely", "C) Reject the term sheet — 20x ARR for a Series A SaaS company is below market (standard is 30-50x), and the liquidation preference and anti-dilution terms confirm the investor is undervaluing the company", "D) Accept the valuation but demand removing all protective provisions — a Rs.100 Cr pre-money should come with clean terms including no liquidation preference and no anti-dilution at all"], correct: "A" },

  { id: "X37", category: "Regulatory Compliance", domain: "Strategic Advisory",
    question: "A foreign company wants to set up operations in India. Options: (i) 100% subsidiary (private limited), (ii) Joint venture with an Indian partner (51:49), (iii) Branch office, (iv) LLP with Indian designated partner. The company is in the single-brand retail sector (FDI limit: 100% with 30% local sourcing after 5 years). Revenue plan: Rs.500 Cr by Year 5 with 200 stores. Your recommendation on the optimal structure considering FEMA, Companies Act, and GST registration requirements is:",
    options: ["A) 100% WOS (Wholly Owned Subsidiary) under automatic route — provides full control, limited liability, easier repatriation of profits, single GST registration per state, and meets FDI policy for single-brand retail; flag the 30% local sourcing compliance timeline and recommend building a sourcing roadmap from Year 1", "B) Joint venture 51:49 — provides local market knowledge and pre-existing supplier relationships; the 49% foreign holding also avoids the 30% local sourcing requirement under the FDI policy", "C) Branch office — simplest structure with no board/AGM requirements; profits can be freely repatriated and GST registration is needed only in the state where the branch is registered", "D) LLP structure — provides pass-through taxation, limited liability, and minimal compliance burden; ideal for a retail operation with 200 stores across multiple states"], correct: "A" },

  { id: "X38", category: "Business Strategy", domain: "Strategic Advisory",
    question: "A CA firm (15 partners, 120 staff, revenue Rs.25 Cr) derives 60% revenue from compliance (audit + tax filing), 25% from advisory, and 15% from litigation support. Compliance revenue has been flat for 3 years while advisory grew 30% YoY. Two senior partners (handling 40% of compliance clients) are retiring in 18 months. The managing partner asks you to develop a 3-year transformation strategy. The most effective approach is:",
    options: ["A) Phase 1 (0-6 months): Implement succession plan — transition retiring partners' clients to 3-4 senior managers with partner mentoring; Phase 2 (6-18 months): invest in advisory capabilities — hire 3 specialists (forensic, valuations, ESG), develop service offerings, cross-sell to compliance clients; Phase 3 (18-36 months): restructure revenue mix targeting 40% advisory, build technology-led compliance practice reducing headcount dependency", "B) Immediately hire 2 new partners to replace the retiring ones with identical skill sets — maintaining the 60% compliance revenue base is critical for firm stability and cash flow", "C) Merge with a larger firm that has advisory depth — building advisory capabilities organically is too slow and expensive for a firm of this size with a 18-month partner transition crisis", "D) Pivot 100% to advisory and wind down all compliance work — the compliance business is a commodity with declining margins and no firm should be dependent on compliance revenue"], correct: "A" },

  // ═══════════════════════════════════════════════════════════════
  // DOMAIN 5: PROFESSIONAL JUDGMENT & LEADERSHIP (7 questions)
  // ═══════════════════════════════════════════════════════════════
  { id: "X39", category: "Professional Ethics", domain: "Professional Judgment",
    question: "You are a partner in a mid-size CA firm. A listed company's promoter (a family friend and your firm's largest client — Rs.2 Cr annual fees) asks you to certify a net worth statement that overstates assets by Rs.50 Cr for a bank loan application. He promises to 'make the numbers real' within 6 months through a planned asset purchase. Refusing could mean losing the client and 15% of your firm's revenue. Your response should be:",
    options: ["A) Refuse the certification outright — document your refusal and the reasons in writing, advise the promoter that certifying inflated net worth is a criminal offense under Section 447/448 of the Companies Act and the Negotiable Instruments Act, assess whether you should continue as auditor given the trust breach, and prepare the firm for potential client loss by diversifying the revenue base", "B) Issue the net worth certificate with a future-dated caveat ('based on management representation of planned acquisitions') — this provides the client what they need while protecting you with disclosure", "C) Decline to certify personally but suggest a junior partner handle it — maintaining plausible deniability while keeping the client relationship intact for the firm", "D) Certify the current accurate net worth and provide a separate comfort letter projecting the Rs.50 Cr increase based on the planned asset purchase — this satisfies the bank without misrepresentation"], correct: "A" },

  { id: "X40", category: "Leadership & Team Management", domain: "Professional Judgment",
    question: "You manage a team of 8 CAs and 12 semi-qualified staff. During peak season (January-March), three key team members resign simultaneously. You have: 15 statutory audits, 200+ tax returns, 8 GST assessments, and a major due diligence engagement — all with non-negotiable deadlines. Your resource plan is:",
    options: ["A) Immediate triage: classify engagements by deadline and risk; personally take over the due diligence and 3 highest-risk audits; redistribute remaining work with daily check-ins; hire 2 experienced freelance CAs for the peak period; negotiate 2-week extensions where possible; institute parallel review to maintain quality despite speed", "B) Inform all clients about the staffing situation and request deadline extensions across the board — honesty about capacity constraints is the most professional approach", "C) Distribute all work equally among remaining staff regardless of skill level — everyone should stretch beyond their comfort zone during crunch periods to handle the emergency", "D) Prioritize only the revenue-critical engagements (due diligence + top 5 audits), defer all tax returns and GST assessments to post-April, and accept the late filing penalties as a cost of the staffing crisis"], correct: "A" },

  { id: "X41", category: "Client Relationship", domain: "Professional Judgment",
    question: "A longstanding audit client (8 years) is unhappy with your increased audit fees (from Rs.12L to Rs.18L, due to Ind AS transition complexity and expanded CARO reporting). The client has received a quote of Rs.10L from a competitor firm. The client's CFO calls you and says: 'Match the Rs.10L or we're switching.' Your response and strategy are:",
    options: ["A) Explain the value-add clearly: itemize the additional work (Ind AS adjustments, KAM reporting, CARO 2020 compliance, RPT verification) vs. prior year scope; share a comparison of what the Rs.10L quote likely excludes; offer a phased fee increase (Rs.15L this year) as a compromise; if they still insist on Rs.10L, let them go — underpricing damages the profession and your firm's sustainability", "B) Match the Rs.10L immediately — retaining the client for 8+ years of institutional knowledge and relationship value is worth the reduced margin in the short term", "C) Counter with Rs.8L to undercut the competitor — aggressive pricing wins the retention and you can make up the margin through advisory cross-selling over the next 2 years", "D) Tell the CFO that audit fee reduction requests should be directed to the Audit Committee, not negotiated directly — this creates a governance buffer that typically results in the original fee being retained"], correct: "A" },

  { id: "X42", category: "Conflict Resolution", domain: "Professional Judgment",
    question: "You are the concurrent auditor of Bank X and also the statutory auditor of Company Y. During the bank audit, you discover that Company Y has submitted forged financial statements to Bank X for a Rs.75 Cr loan sanction. You are bound by confidentiality to both clients. The amount is material to both the bank's loan book and the company's reported financials. Under the ICAI Code of Ethics, Companies Act, and RBI guidelines, your course of action is:",
    options: ["A) Immediately assess the conflict of interest — you cannot continue serving both clients; inform the bank's audit committee of the forged documents (your duty as concurrent auditor overrides client confidentiality when fraud is discovered); separately, consider your position as statutory auditor of Company Y where this fraud is also reportable under Section 143(12); resign from one engagement to resolve the conflict", "B) Maintain confidentiality for both clients — the Code of Ethics requires you to protect client information even when fraud is discovered; report the matter anonymously to RBI's fraud monitoring cell", "C) Inform Company Y's management first and give them 30 days to rectify the loan application — this allows the company to self-correct before you escalate to the bank", "D) Resign from both engagements immediately without disclosing the reason — resignation resolves the conflict while maintaining confidentiality obligations to both clients"], correct: "A" },

  { id: "X43", category: "Mentoring & Knowledge Transfer", domain: "Professional Judgment",
    question: "You notice a pattern in your firm: newly qualified CAs (0-2 years PQE) are technically strong from exam preparation but struggle with: (i) client communication and managing expectations, (ii) exercising professional judgment in grey areas (vs. seeking binary answers), (iii) writing concise, actionable reports instead of verbose theoretical analyses, (iv) managing multiple deadlines without senior hand-holding. As a senior manager, your development program should prioritize:",
    options: ["A) Structured mentoring with real engagement exposure: (i) pair each CA with a client-facing senior for 3 months of shadowed client meetings, (ii) create a 'judgment journal' — weekly grey-area scenarios from live engagements discussed in team sessions, (iii) implement a 'one-page rule' — every draft report must first be summarized in one page before expansion, (iv) assign 3 concurrent small engagements from Week 1 with weekly planning reviews rather than sequential single-client assignments", "B) Send all newly qualified CAs for a 2-week external communication and leadership workshop — external training is more effective than internal mentoring for soft skills development", "C) Assign newly qualified CAs exclusively to low-complexity compliance work for the first year until they naturally develop the judgment and communication skills through experience and observation", "D) Create a 200-page Standard Operating Procedures manual covering all common scenarios — this gives new CAs a reference for handling grey areas without needing to develop independent judgment"], correct: "A" },

  { id: "X44", category: "Technology & Innovation", domain: "Professional Judgment",
    question: "Your CA firm handles 500+ GST returns, 300+ income tax returns, and 50 statutory audits annually. Current process: all returns are prepared in Excel, reviewed manually, and filed individually through the portal. Average preparation time: 4 hours per GST return, 6 hours per ITR, 120 hours per audit. The managing partner gives you a budget of Rs.15 Lakhs to implement technology improvements with a target of 40% efficiency gain. Your technology roadmap is:",
    options: ["A) Phase 1 (Rs.5L): Deploy cloud-based GST automation tool with auto-reconciliation and bulk filing — targets 60% time reduction on GST returns (2,000 hours saved); Phase 2 (Rs.5L): Implement tax computation software with auto-populated ITR forms and digital signature integration — targets 40% reduction on ITR preparation; Phase 3 (Rs.5L): Introduce audit analytics platform with data extraction, ratio analysis, and sampling automation — targets 25% reduction in audit hours; total projected savings: 3,000+ hours annually", "B) Invest entire Rs.15L in an ERP system for the firm — this will automate all internal processes and the efficiency gains in return preparation will follow naturally as the ERP integrates with external portals", "C) Hire 3 additional data entry staff at Rs.5L each instead of technology — human capital is more flexible than technology for a professional services firm handling diverse client requirements", "D) Invest Rs.15L in a single AI-powered audit automation platform — audit has the highest per-engagement time and automating it first will demonstrate the biggest ROI to the managing partner"], correct: "A" },

  { id: "X45", category: "Practice Management", domain: "Professional Judgment",
    question: "You are evaluating whether to accept a new engagement: statutory audit of a company with revenue Rs.200 Cr. The company has a history of: late fee payments (3 prior auditors changed in 5 years), aggressive accounting positions, a promoter known for pressuring auditors on provisions. The potential fee is Rs.25 Lakhs (above market). Your firm's total revenue is Rs.80 Lakhs. Under the ICAI ethical framework and professional risk management principles, your acceptance decision should be:",
    options: ["A) Decline the engagement — the fee represents 31% of firm revenue (exceeding the 15% single-client dependency threshold), the history of auditor rotation is a red flag for management integrity, and the aggressive accounting culture signals high audit risk that could lead to regulatory action against your firm; the premium fee is compensation for risk, not value", "B) Accept with conditions — require fee deposit in advance, engage a peer reviewer, and include a clause allowing mid-term resignation; the Rs.25L fee is transformative for an Rs.80L firm", "C) Accept and assign the most experienced partner with detailed engagement letter terms — the prior auditors may have been inexperienced, and your firm's quality can manage the aggressive accounting", "D) Accept at Rs.40L (with risk premium) — if the company agrees to pay above-market, it signals they value quality audit and will likely cooperate with your firm's professional standards"], correct: "A" },

  // ═══════════════════════════════════════════════════════════════
  // DOMAIN 6: AUTOMOBILE INDUSTRY KNOWLEDGE (5 questions)
  // ═══════════════════════════════════════════════════════════════
  { id: "X46", category: "Automobile – Revenue & Warranty", domain: "Automobile Industry",
    question: "An automobile manufacturer sells 10,000 vehicles at Rs.8 Lakhs each with a 3-year/1,00,000 km standard warranty. Historical data shows average warranty claims cost Rs.12,000 per vehicle over the warranty period (70% in Year 1, 20% in Year 2, 10% in Year 3). Under Ind AS 37 and Ind AS 115, the warranty provision to be created at the time of sale and its classification are:",
    options: ["A) Provision of Rs.12 Cr (Rs.12,000 × 10,000 vehicles) recognized as a current and non-current liability split based on the expected timing of claims — this is an assurance-type warranty bundled with the vehicle sale, not a separate performance obligation under Ind AS 115", "B) No provision required — warranty costs should be expensed as and when claims are actually received and processed since the exact amount per vehicle is uncertain at the time of sale", "C) Provision of Rs.12 Cr recognized entirely as a separate performance obligation under Ind AS 115 with deferred revenue of Rs.12 Cr recognized over 3 years as warranty service is provided", "D) Provision of Rs.8.4 Cr (Year 1 expected claims only) since provisions under Ind AS 37 are limited to obligations expected to be settled within 12 months of the reporting date"], correct: "A" },

  { id: "X47", category: "Automobile – Inventory & Costing", domain: "Automobile Industry",
    question: "An auto component manufacturer supplies brake pads to an OEM under a just-in-time (JIT) contract. The manufacturer holds: Raw material (steel, friction compounds) Rs.15 Cr, WIP Rs.8 Cr, Finished goods at plant Rs.3 Cr, Goods-in-transit to OEM Rs.2 Cr, Consignment stock at OEM warehouse Rs.5 Cr. NRV of finished goods has dropped to 85% of cost due to the OEM announcing a model discontinuation. Under Ind AS 2, the inventory valuation in the manufacturer's books is:",
    options: ["A) Raw material and WIP at cost (Rs.23 Cr), finished goods and GIT written down to NRV (Rs.4.25 Cr instead of Rs.5 Cr), consignment stock at NRV (Rs.4.25 Cr instead of Rs.5 Cr) — total inventory Rs.31.50 Cr with Rs.1.50 Cr write-down charged to P&L since the model discontinuation triggers NRV assessment on all finished/near-finished inventory", "B) All inventory at cost Rs.33 Cr — NRV write-down applies only when goods are physically returned by the OEM, not based on anticipated future demand reduction from model discontinuation", "C) Only consignment stock written down to NRV (Rs.4.25 Cr) since that is the only inventory where the risk of obsolescence has crystallized; all other inventory remains at cost", "D) Entire inventory written down to 85% of cost (Rs.28.05 Cr) since the OEM model discontinuation affects the entire supply chain from raw material to finished goods equally"], correct: "A" },

  { id: "X48", category: "Automobile – GST & Compliance", domain: "Automobile Industry",
    question: "An automobile dealer in Maharashtra receives vehicles from the manufacturer (ex-factory Rs.10L per unit, 28% GST + 22% Compensation Cess on SUVs). The dealer sells to a customer in Goa at Rs.12L plus applicable taxes. The dealer also provides accessories fitting (Rs.50,000, 28% GST) and extended warranty (Rs.30,000, 18% GST). The total GST liability and the ITC position for the dealer on one SUV transaction are:",
    options: ["A) Output IGST: Rs.3.36L on vehicle (28% of Rs.12L) + Cess Rs.2.64L (22% of Rs.12L) + IGST Rs.14,000 on accessories + IGST Rs.5,400 on warranty = Rs.6.19L; ITC of Rs.5L (Rs.2.8L GST + Rs.2.2L Cess on purchase) available; net payable approximately Rs.1.19L — inter-state sale to Goa attracts IGST, and Compensation Cess ITC can only offset Cess output", "B) Output CGST+SGST: Rs.3.36L on vehicle + Rs.14,000 + Rs.5,400; no Compensation Cess on dealer sale since cess is levied only at manufacturing stage; ITC of Rs.5L fully adjustable", "C) Output IGST Rs.6.19L with full ITC set-off of Rs.5L including cross-utilization of Cess credit against IGST — net payable Rs.1.19L with Cess credit used to offset the IGST liability", "D) No GST on the vehicle sale — automobile dealers operate under the margin scheme where GST is payable only on the dealer's margin of Rs.2L, not on the full sale price"], correct: "A" },

  { id: "X49", category: "Automobile – Cost Audit & Scrappage", domain: "Automobile Industry",
    question: "An automobile manufacturer is subject to cost audit under Companies (Cost Records and Audit) Rules. During the cost audit, you find: (i) Scrap rate on the stamping press line is 8% vs. industry benchmark of 4-5%, (ii) The company is claiming Rs.15 Cr government subsidy under the PLI scheme for auto components but has not separately tracked eligible vs. ineligible production costs, (iii) Tool amortization is charged on a straight-line basis over 5 years, but the actual tool life (based on die strike counts) is only 3 years. The most material cost audit finding and its financial impact are:",
    options: ["A) Item (iii) is most material — understating tool amortization over 5 years instead of 3 years understates product cost by approximately Rs.8-10 Cr annually (assuming Rs.20 Cr annual tooling spend), inflates margins, and could affect PLI subsidy eligibility under item (ii) since product costs are the basis for value addition calculation", "B) Item (i) is most material — the 3-4% excess scrap rate on high-volume stamping directly increases variable cost per unit and represents material wastage that should be separately reported in the cost audit report", "C) Item (ii) is most material — failure to track PLI-eligible costs could result in subsidy clawback of the entire Rs.15 Cr if the government audits the claim and finds non-compliance", "D) All three findings are equally material and should be reported as separate qualifications in the cost audit report without ranking them by financial impact"], correct: "A" },

  { id: "X50", category: "Automobile – EV Transition & Accounting", domain: "Automobile Industry",
    question: "A traditional ICE (Internal Combustion Engine) automobile company is transitioning to electric vehicles. It has: (i) ICE engine plant (book value Rs.200 Cr, remaining useful life 15 years) being phased out over 5 years, (ii) Rs.150 Cr invested in EV battery technology R&D over 2 years, (iii) Dealer network requires Rs.80 Cr investment for EV charging infrastructure, (iv) Inventory of ICE-specific components worth Rs.45 Cr with declining demand. Under Ind AS 36, Ind AS 38, and Ind AS 2, the accounting treatment across all four items is:",
    options: ["A) (i) Impairment test required — if recoverable amount of ICE CGU falls below Rs.200 Cr due to reduced cash flows over shortened 5-year horizon, recognize impairment loss; (ii) Capitalize development costs meeting Ind AS 38 criteria (technical feasibility demonstrated), expense pure research; (iii) Capitalize as leasehold improvements or property, plant and equipment depending on ownership structure; (iv) Write down to NRV based on realistic demand forecasts — likely significant provision required", "B) (i) Continue depreciating over 15 years — the plant is still operational and generating revenue; (ii) Expense all Rs.150 Cr as R&D costs since EV technology is too uncertain for capitalization; (iii) Expense as marketing/distribution cost in the year incurred; (iv) No write-down needed until the components are physically scrapped or returned", "C) (i) Accelerate depreciation to 5 years prospectively but no impairment test needed; (ii) Capitalize the full Rs.150 Cr as an intangible asset with indefinite useful life; (iii) Treat as a finance lease arrangement with dealer network; (iv) Write down 50% as a conservative estimate", "D) Treat the entire EV transition as a business combination under Ind AS 103 — the traditional ICE business and EV business are separate CGUs and should be accounted for as if the company acquired the EV business segment"], correct: "A" },

  // ═══════════════════════════════════════════════════════════════
  // DOMAIN 7: CASE LAW (1 question — always included)
  // ═══════════════════════════════════════════════════════════════
  { id: "XCL1", category: "Case Law – Landmark Judgment", domain: "Case Law",
    question: "In the landmark Supreme Court judgment of Vodafone International Holdings BV v. Union of India (2012), the core issue was whether capital gains tax could be levied in India on the transfer of shares of a Cayman Islands company (CGP Investments) by a Netherlands entity (Vodafone) to another foreign entity, where the underlying asset was a 67% indirect interest in Hutchison Essar (an Indian company). The Supreme Court's ruling and its significance for corporate structuring were:",
    options: ["A) The Supreme Court ruled in favor of Vodafone — holding that India cannot tax indirect transfers of capital assets; the transaction was a transfer of shares of a foreign company outside India, and the Revenue cannot 'look through' legitimate corporate structures to tax the transfer; this led to the Government introducing retrospective amendment via Section 9(1)(i) Explanation 5 in the Finance Act 2012 to override the judgment", "B) The Supreme Court ruled in favor of the Revenue — holding that since the underlying value was derived from Indian assets (Hutchison Essar), India had the right to tax the capital gains regardless of the offshore structure; Vodafone was directed to pay Rs.11,000 Cr in capital gains tax", "C) The Supreme Court declared the matter as non-justiciable — ruling that international tax disputes between two foreign entities regarding Indian assets must be resolved through the Mutual Agreement Procedure (MAP) under the India-Netherlands DTAA, not through Indian courts", "D) The Supreme Court applied GAAR provisions (retroactively) to pierce the corporate veil and held that the Cayman Islands structure was a sham designed solely for tax avoidance — ordering Vodafone to pay tax plus 200% penalty under the anti-avoidance provisions"], correct: "A" },

  // ═══════════════════════════════════════════════════════════════
  // DOMAIN 8: REASONING & ANALYTICAL (3 questions)
  // ═══════════════════════════════════════════════════════════════
  { id: "XR1", category: "Analytical Reasoning", domain: "Reasoning & Analytical",
    question: "A CA firm is auditing four subsidiaries (P, Q, R, S) of a group. The following constraints apply: (1) The partner who audits P cannot audit R. (2) Q must be audited before S. (3) The partner who audits S must also audit either P or Q. (4) R and Q cannot be audited by the same partner. If Partner X audits Q, which of the following must be true?",
    options: ["A) Partner X must also audit S, because S requires the same partner as P or Q (constraint 3), and since X audits Q, X satisfies that condition; additionally, Q before S (constraint 2) is naturally met within X's sequence", "B) Partner X must also audit P, because the partner auditing Q must audit all subsidiaries that Q has intercompany transactions with under SA 600", "C) Partner X cannot audit S, because auditing both Q and S would violate the rotation requirements under the Companies Act 2013 Section 139(2)", "D) Partner X must audit R as well, because constraints only restrict P-R pairing and Q-R pairing is permitted under all four constraints"], correct: "A" },

  { id: "XR2", category: "Logical Reasoning", domain: "Reasoning & Analytical",
    question: "Five companies (A through E) report the following financial metrics. A has the highest revenue but lowest profit margin. B has higher ROCE than C but lower than D. E's debt-to-equity ratio is exactly twice that of C. D has the second-highest revenue. C's profit margin is higher than D's but lower than E's. If an investor wants to pick exactly two companies such that: (i) at least one has above-median profit margin, and (ii) the combined debt exposure is minimized, which pair should be selected?",
    options: ["A) D and B - D has the second-highest revenue with decent ROCE (higher than B's is wrong - B has lower ROCE than D), and B's debt position combined with D gives the lowest combined debt since E has twice C's debt ratio, making E expensive on debt; meanwhile D and B together ensure at least one above-median margin through B", "B) B and E - because E has the highest profit margin (satisfying condition i) and B has moderate metrics, but this ignores that E has twice C's debt ratio making combined debt exposure high", "C) A and C - because A's highest revenue offsets C's moderate metrics, but A has the lowest profit margin so neither may be above median, violating condition (i)", "D) D and E - because both have strong individual metrics, but E's debt-to-equity at twice C's level means combined debt exposure is not minimized"], correct: "A" },

  { id: "XR3", category: "Data Interpretation", domain: "Reasoning & Analytical",
    question: "An automobile dealer's quarterly data shows: Q1 - 120 units sold, Rs.2.4 Cr revenue, 8% margin; Q2 - 150 units sold, Rs.3.3 Cr revenue, 10% margin; Q3 - 90 units sold, Rs.2.07 Cr revenue, 12% margin; Q4 - 180 units sold, Rs.3.42 Cr revenue, 5% margin. The dealer claims that despite Q4 having the highest volume, the business performed best in Q2 when considering absolute profit contribution. What is the correct analysis?",
    options: ["A) The claim is correct - Q2 absolute profit is Rs.33 Lakhs (Rs.3.3 Cr x 10%), which is the highest; Q1 gives Rs.19.2L, Q3 gives Rs.24.84L, and Q4 gives only Rs.17.1L despite highest volume, because the severely compressed 5% margin on Q4's high revenue yields less absolute profit than Q2's balanced volume-margin combination", "B) The claim is incorrect - Q4 absolute profit is Rs.34.2 Lakhs (Rs.3.42 Cr x 10%), the highest, because the 5% margin figure is the dealer margin and the actual profit includes manufacturer incentives of 5% making effective margin 10%", "C) The claim is incorrect - Q3 has the highest absolute profit at Rs.37.26 Lakhs because the 12% margin applied to 90 premium units generates more value than volume-driven quarters", "D) The claim is partially correct - Q2 and Q4 have identical absolute profits of Rs.33 Lakhs each because the revenue-margin trade-off perfectly balances at these two points"], correct: "A" },
];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ─── Upload Resume ───
app.post("/api/upload-resume", upload.single("resume"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  const sessionKey = req.body.sessionKey || "default";
  resumePaths[sessionKey] = req.file.path;
  res.json({ success: true, filename: req.file.originalname });
});

// ─── Check if already attempted ───
app.post("/api/check-attempt", (req, res) => {
  const { email } = req.body;
  if (attemptedEmails.has(email.toLowerCase().trim())) {
    return res.json({ attempted: true });
  }
  res.json({ attempted: false });
});

// ─── Get questions (shuffled, no answers) ───
// Guarantees: 1 case law question + 2-3 automobile questions + rest from other domains
app.post("/api/questions", (req, res) => {
  const caseLaw = expertQuestions.filter(q => q.domain === "Case Law");
  const reasoningQs = shuffle(expertQuestions.filter(q => q.domain === "Reasoning & Analytical")).slice(0, 2);
  const autoQs = shuffle(expertQuestions.filter(q => q.domain === "Automobile Industry")).slice(0, 3);
  const otherQs = shuffle(expertQuestions.filter(q => q.domain !== "Case Law" && q.domain !== "Automobile Industry" && q.domain !== "Reasoning & Analytical"));
  const selected = [...caseLaw, ...reasoningQs, ...autoQs, ...otherQs.slice(0, 25 - caseLaw.length - reasoningQs.length - autoQs.length)];
  const shuffled = shuffle(selected);
  const questions = shuffled.map((q, i) => {
    const { correct, ...rest } = q;
    return { ...rest, id: i + 1 };
  });
  const sessionId = Date.now() + "_" + Math.random().toString(36).substr(2, 9);
  const answerKey = {};
  shuffled.forEach((q, i) => { answerKey[i + 1] = q.correct; });
  if (!app.locals.sessions) app.locals.sessions = {};
  app.locals.sessions[sessionId] = { answerKey, questions: shuffled };
  res.json({ questions, sessionId });
});

// ─── Domain Groups for Assessment ───
const domainGroups = {
  "Advanced Financial Reporting": ["Ind AS – Business Combinations", "Ind AS – Revenue Recognition", "Ind AS – Financial Instruments", "Ind AS – Consolidation", "Ind AS – Impairment & CGU", "Ind AS – Leases", "Ind AS – Employee Benefits", "Ind AS – Deferred Tax", "Ind AS – Hedge Accounting", "Ind AS – Related Party & Disclosures"],
  "Complex Taxation": ["Transfer Pricing", "International Taxation", "GST – Advanced", "Income Tax – Assessment", "GAAR & Anti-Avoidance", "GST – Litigation", "Income Tax – MAT & Tax Credits", "Transfer Pricing – BEPS", "Income Tax – Capital Gains", "GST – Input Tax Credit"],
  "Audit & Risk": ["Statutory Audit – Complex", "Forensic Audit", "Internal Audit & Controls", "CARO Reporting", "Due Diligence", "Risk Assessment", "Standards on Auditing", "Tax Audit", "Audit – Group & Consolidation", "Ethics & Independence"],
  "Strategic Advisory": ["Valuation", "Restructuring", "M&A Advisory", "Corporate Governance", "Working Capital & Treasury", "Startup & Fund Raising", "Regulatory Compliance", "Business Strategy"],
  "Professional Judgment": ["Professional Ethics", "Leadership & Team Management", "Client Relationship", "Conflict Resolution", "Mentoring & Knowledge Transfer", "Technology & Innovation", "Practice Management"],
  "Automobile Industry": ["Automobile – Revenue & Warranty", "Automobile – Inventory & Costing", "Automobile – GST & Compliance", "Automobile – Cost Audit & Scrappage", "Automobile – EV Transition & Accounting"],
  "Case Law": ["Case Law – Landmark Judgment"],
  "Reasoning & Analytical": ["Analytical Reasoning", "Logical Reasoning", "Data Interpretation"]
};

function getDomainForCategory(cat) {
  for (const [domain, cats] of Object.entries(domainGroups)) {
    if (cats.includes(cat)) return domain;
  }
  return "Other";
}

// ─── Submit test ───
app.post("/api/submit", async (req, res) => {
  const { name, email, answers, timeTaken, tabSwitches, sessionId, experience, specialization, resumeSessionKey } = req.body;

  attemptedEmails.add(email.toLowerCase().trim());

  const session = app.locals.sessions?.[sessionId];
  if (!session) {
    return res.status(400).json({ success: false, message: "Invalid session." });
  }

  const { answerKey, questions: fullQuestions } = session;

  function getOptionText(question, letter) {
    if (!letter || letter === "Not Attempted") return "Not Attempted";
    const opt = question.options.find(o => o.charAt(0) === letter);
    return opt || letter;
  }

  let correctCount = 0;
  let attempted = 0;
  const details = fullQuestions.map((q, i) => {
    const qNum = i + 1;
    const userAns = answers[qNum] || "Not Attempted";
    const isCorrect = userAns === answerKey[qNum];
    if (userAns !== "Not Attempted") attempted++;
    if (isCorrect) correctCount++;
    return {
      id: qNum,
      category: q.category,
      domain: getDomainForCategory(q.category),
      question: q.question,
      correctAnswer: getOptionText(q, answerKey[qNum]),
      candidateAnswer: getOptionText(q, userAns),
      result: userAns === "Not Attempted" ? "SKIPPED" : isCorrect ? "CORRECT" : "WRONG"
    };
  });

  const totalQuestions = fullQuestions.length;
  const percentage = ((correctCount / totalQuestions) * 100).toFixed(1);
  const skipped = totalQuestions - attempted;
  const wrong = attempted - correctCount;
  const minutesTaken = Math.floor(timeTaken / 60);
  const secondsTaken = timeTaken % 60;

  const domainScores = {};
  for (const domain of Object.keys(domainGroups)) {
    domainScores[domain] = { correct: 0, total: 0 };
  }
  details.forEach(d => {
    const dom = d.domain;
    if (!domainScores[dom]) domainScores[dom] = { correct: 0, total: 0 };
    domainScores[dom].total++;
    if (d.result === "CORRECT") domainScores[dom].correct++;
  });

  const categoryMap = {};
  details.forEach(d => {
    if (!categoryMap[d.category]) categoryMap[d.category] = { correct: 0, total: 0 };
    categoryMap[d.category].total++;
    if (d.result === "CORRECT") categoryMap[d.category].correct++;
  });

  function getRating(pct) {
    if (pct >= 85) return "Outstanding";
    if (pct >= 70) return "Strong";
    if (pct >= 55) return "Competent";
    if (pct >= 40) return "Developing";
    return "Needs Improvement";
  }

  function getBar(pct) {
    const filled = Math.round(pct / 5);
    return "█".repeat(filled) + "░".repeat(20 - filled) + ` ${pct}%`;
  }

  const frPct = domainScores["Advanced Financial Reporting"]?.total > 0 ? Math.round((domainScores["Advanced Financial Reporting"].correct / domainScores["Advanced Financial Reporting"].total) * 100) : 0;
  const taxPct = domainScores["Complex Taxation"]?.total > 0 ? Math.round((domainScores["Complex Taxation"].correct / domainScores["Complex Taxation"].total) * 100) : 0;
  const auditPct = domainScores["Audit & Risk"]?.total > 0 ? Math.round((domainScores["Audit & Risk"].correct / domainScores["Audit & Risk"].total) * 100) : 0;
  const stratPct = domainScores["Strategic Advisory"]?.total > 0 ? Math.round((domainScores["Strategic Advisory"].correct / domainScores["Strategic Advisory"].total) * 100) : 0;
  const judgPct = domainScores["Professional Judgment"]?.total > 0 ? Math.round((domainScores["Professional Judgment"].correct / domainScores["Professional Judgment"].total) * 100) : 0;

  let strengths = [];
  let improvements = [];

  if (frPct >= 70) strengths.push("Deep command of Ind AS and financial reporting complexities — can independently handle consolidation, business combinations, and complex instrument accounting");
  else if (frPct >= 50) improvements.push("Adequate Ind AS knowledge but gaps in advanced areas like hedge accounting, CGU impairment allocation, and measurement period adjustments");
  else improvements.push("Significant gaps in advanced financial reporting — needs structured training on Ind AS application in complex scenarios before handling listed company engagements");

  if (taxPct >= 70) strengths.push("Strong expertise in complex taxation including transfer pricing, international tax, and advanced GST — can lead tax advisory engagements independently");
  else if (taxPct >= 50) improvements.push("Good foundational tax knowledge but needs deeper expertise in transfer pricing, GAAR, and cross-border structuring for senior-level advisory work");
  else improvements.push("Taxation knowledge needs significant enhancement beyond compliance level — strategic tax advisory capability is limited");

  if (auditPct >= 70) strengths.push("Excellent audit judgment — demonstrates ability to assess risk, challenge management estimates, and navigate complex audit scenarios including forensic investigations");
  else if (auditPct >= 50) improvements.push("Competent in standard audit procedures but needs development in forensic analysis, ICFR evaluation, and complex audit judgment scenarios");
  else improvements.push("Audit capabilities limited to routine engagements — needs mentoring for complex listed company audits and risk assessment");

  if (stratPct >= 70) strengths.push("Strong strategic and business advisory acumen — demonstrates ability to advise on valuations, M&A, restructuring, and complex corporate transactions");
  else if (stratPct >= 50) improvements.push("Shows advisory potential but needs broader exposure to deal structuring, valuation methodologies, and cross-functional business advisory");
  else improvements.push("Limited exposure to strategic advisory — currently suited for execution roles rather than client-facing advisory positions");

  if (judgPct >= 70) strengths.push("Exceptional professional judgment and leadership qualities — demonstrates ethical backbone, conflict resolution ability, and team management readiness for a partner-track role");
  else if (judgPct >= 50) improvements.push("Good professional instincts but needs more experience managing ethical dilemmas, client conflicts, and team leadership in high-pressure situations");
  else improvements.push("Professional judgment needs development — may struggle with ambiguous ethical situations and multi-stakeholder conflict management");

  if (tabSwitches === 0) strengths.push("Complete test integrity maintained — zero tab switches throughout a 30-minute expert-level assessment");
  else if (tabSwitches <= 2) improvements.push(`Minor focus concern — ${tabSwitches} tab switch(es) detected`);
  else improvements.push(`Integrity concern — ${tabSwitches} tab switches detected during a proctored assessment`);

  const overallPct = parseFloat(percentage);
  let overallFit = "";
  let fitEmoji = "";
  let fitSummary = "";

  if (overallPct >= 72 && stratPct >= 60 && judgPct >= 60) {
    fitEmoji = "🟢";
    overallFit = "SENIOR / PARTNER-TRACK READY";
    fitSummary = "Candidate demonstrates the technical depth, strategic thinking, and professional judgment expected at senior manager/director level. Recommended for leadership roles with client-facing advisory responsibility. Shows readiness for complex, multi-stakeholder engagements.";
  } else if (overallPct >= 56 && (auditPct >= 50 || taxPct >= 50)) {
    fitEmoji = "🟡";
    overallFit = "STRONG PERFORMER — MANAGER LEVEL";
    fitSummary = "Solid technical foundation with good professional skills. Well-suited for a manager role with exposure to complex engagements. Recommend targeted development in weaker domains before considering for partner-track advancement. Can independently manage engagement teams.";
  } else if (overallPct >= 40) {
    fitEmoji = "🟠";
    overallFit = "NEEDS DEVELOPMENT — SENIOR ASSOCIATE LEVEL";
    fitSummary = "Technical knowledge is present but depth is insufficient for senior roles. Recommend a structured 12-month development plan with focused training on identified weak domains. Best suited for execution roles under partner/manager supervision.";
  } else {
    fitEmoji = "🔴";
    overallFit = "BELOW EXPECTED PROFICIENCY";
    fitSummary = "Performance is significantly below what is expected from a qualified CA with 2+ years of experience. Major gaps across multiple competency domains. Recommend a fundamental reassessment of the candidate's practice area alignment and intensive upskilling before considering for any client-facing role.";
  }

  let expertNote = "";
  if (frPct >= 70 && taxPct >= 70) {
    expertNote = "The candidate shows DUAL EXPERTISE in both financial reporting and taxation — a rare and highly valuable combination. Consider for complex engagements requiring integrated financial and tax advisory.";
  } else if (auditPct >= 70 && stratPct >= 70) {
    expertNote = "The candidate demonstrates strong AUDIT + ADVISORY capabilities — well-positioned for due diligence, forensic, and transaction advisory engagements.";
  } else if (judgPct >= 70 && stratPct >= 70) {
    expertNote = "The candidate shows exceptional LEADERSHIP + STRATEGIC skills — consider for client relationship management and business development roles alongside technical work.";
  } else if (overallPct >= 60) {
    expertNote = "The candidate shows a well-rounded profile suitable for a generalist CA practice. Domain-specific specialization may be developed through targeted exposure.";
  } else {
    expertNote = "The candidate's profile suggests the need for focused development before being assigned to complex or independent engagements. Consider a structured mentoring program.";
  }

  let categoryBreakdown = "";
  for (const [cat, data] of Object.entries(categoryMap)) {
    const catPct = Math.round((data.correct / data.total) * 100);
    categoryBreakdown += `      ${cat.padEnd(38)} : ${data.correct}/${data.total} (${catPct}%)\n`;
  }

  let domainBreakdown = "";
  for (const [domain, data] of Object.entries(domainScores)) {
    if (data.total === 0) continue;
    const dPct = Math.round((data.correct / data.total) * 100);
    domainBreakdown += `      ${domain.padEnd(35)} : ${data.correct}/${data.total}  ${getBar(dPct)}  [${getRating(dPct)}]\n`;
  }

  let detailedBreakdown = "";
  details.forEach(d => {
    const icon = d.result === "CORRECT" ? "✅" : d.result === "WRONG" ? "❌" : "⬜";
    detailedBreakdown += `
      Q${d.id}. [${d.category}] — Domain: ${d.domain}
      ${d.question.substring(0, 200)}${d.question.length > 200 ? "..." : ""}
      Correct: ${d.correctAnswer.substring(0, 120)}...
      Candidate: ${d.candidateAnswer.substring(0, 120)}...
      ${icon} ${d.result}
      ──────────────────────────────────────────────────`;
  });

  let strengthsList = strengths.length > 0 ? strengths.map((s, i) => `      ${i + 1}. ${s}`).join("\n") : "      None identified";
  let improvementsList = improvements.length > 0 ? improvements.map((s, i) => `      ${i + 1}. ${s}`).join("\n") : "      None identified";

  const emailBody = `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            EXPERT CA ASSESSMENT REPORT
            Enclaro Advisory Services
            ─── Qualified CA (2+ Years PQE) ───
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

CANDIDATE INFORMATION
      Name              :  ${name}
      Email             :  ${email}
      Qualification     :  CA (Qualified) — ${experience || "2+"} Years PQE
      Specialization    :  ${specialization || "Not specified"}
      Assessment Level  :  EXPERT (Partner-Track Evaluation)
      Date              :  ${new Date().toLocaleDateString("en-IN", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}
      Time Taken        :  ${minutesTaken} min ${secondsTaken} sec (out of 30 min)
      Tab Switches      :  ${tabSwitches || 0}
      Resume            :  ${resumePaths[resumeSessionKey] ? "Attached" : "Not uploaded"}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
OVERALL SCORE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
      Total Questions    :  ${totalQuestions}
      Attempted          :  ${attempted}
      Correct            :  ${correctCount}
      Wrong              :  ${wrong}
      Skipped            :  ${skipped}
      ──────────────────────────────────────
      SCORE              :  ${correctCount}/${totalQuestions}  (${percentage}%)
      RATING             :  ${getRating(overallPct)}
      ──────────────────────────────────────

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOMAIN-WISE COMPETENCY ASSESSMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${domainBreakdown}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TOPIC-WISE BREAKDOWN
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${categoryBreakdown}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
KEY STRENGTHS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${strengthsList}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
AREAS FOR DEVELOPMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${improvementsList}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
EXPERT PROFILE ASSESSMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

      ${expertNote}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${fitEmoji} SENIORITY ASSESSMENT — ${overallFit}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

      ${fitSummary}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DETAILED QUESTION-WISE ANALYSIS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${detailedBreakdown}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
      Expert Assessment conducted by Enclaro Advisory Services
      Report generated on ${new Date().toLocaleString("en-IN", { dateStyle: "full", timeStyle: "short" })}
      Assessment Level: Expert — Qualified CA (2+ Years PQE)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`;

  delete app.locals.sessions[sessionId];

  try {
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });

    const mailOptions = {
      from: `"Enclaro Expert Assessment" <${process.env.SMTP_USER}>`,
      to: "advisors@enclaro.in",
      subject: `${fitEmoji} Expert CA Assessment | ${name} | ${experience || "2+"}yr PQE | Score: ${percentage}% [${getRating(overallPct)}] | ${overallFit}`,
      text: emailBody,
      attachments: []
    };

    const resumePath = resumePaths[resumeSessionKey];
    if (resumePath && fs.existsSync(resumePath)) {
      mailOptions.attachments.push({
        filename: `Resume_${name.replace(/\s+/g, "_")}${path.extname(resumePath)}`,
        path: resumePath
      });
    }

    await transporter.sendMail(mailOptions);
    console.log(`✅ Expert report emailed for ${name} (${percentage}%)`);

    if (resumePath && fs.existsSync(resumePath)) {
      fs.unlinkSync(resumePath);
      delete resumePaths[resumeSessionKey];
    }

    res.json({ success: true, message: "Assessment submitted successfully." });
  } catch (err) {
    console.error("Email error:", err.message);
    console.log("\n========= BACKUP REPORT =========");
    console.log(emailBody);
    console.log("=================================\n");
    res.json({ success: true, message: "Assessment submitted successfully.", emailError: true });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\n✅ Expert CA Assessment server running at http://localhost:${PORT}`);
  console.log(`📧 Email: ${process.env.SMTP_USER || "NOT SET"}\n`);
});

module.exports = app;
