# Brief: unofficial demo portal for Shree S. D. Shethia College of Education, Mundra

**Update (testing phase):** the site is now a real-content testing version (banner: "Testing version — not yet the college's official website"); the role-portal demo, its fictional people and the "Roles"/workflow sections below are retired (see build/parts-demo/). The facts table is still the only source of built-in facts.

Status (v1, historical): demo concept. **Not the official website.** Official site: https://sdsbedcollege.org/

## Facts used, with sources
Source A: sdsbedcollege.org (about, programme, contact pages), read 2026-12-15. Source B: careers360 and collegedekho listings, and the KSKV circular (earlier PM brief), used only where A is silent.

| Fact | Used as | Source |
|---|---|---|
| Name | Shree S. D. Shethia College of Education, Mundra | A |
| Type | Grant-in-aid B.Ed college (described as the only one in Kutch). Not private. | A |
| Address | Near Mahesh Nagar, Anjar Road, Opp. Kudarati Upchar Kendra, Mundra, Dist. Kachchh, Gujarat | A |
| Founded | College 1970, own building 1988, Gujarat Govt award of Rs 50,000 for excellence in 1990 | A |
| Trust | R. D. Education Trust, founded 1908 by Late Mr. Ranashibhai Devapuj of Moti Khakhar. Also runs R.D. Boys and Girls High School (1930/31), C.K.M. Girls High School (1967), Sheth L.N. P.T.C. College (1976). Used in the heritage timeline. | A |
| Programme | B.Ed, 2 years / 4 semesters, full time | A, B |
| Affiliation and admission | Affiliated to KSKV Kachchh University, Bhuj (confirmed by the project owner, 2026-12-15). The college site's older text says Gujarat University / IITE. Admission via the Government of Gujarat central process. | Owner |
| Intake | 50 seats | A |
| Method subjects | Group A: Gujarati, Sanskrit, Hindi, Social Science. Group B: English, Science & Technology, Maths. Trainees choose. | A |
| Eligibility | 50% in Bachelor's/Master's (Science, Social Sciences, Humanities) or 55% in BE/BTech (Science/Maths); 5% relaxation SC/ST. Checker uses this, marked verify. | A |
| Recognition | States it meets NCTE, UGC, university norms. NAAC accredited: **no grade shown**, "see official site". | A |
| Facilities | Library, Lab, Seminar/Workshop/Conference hall | A |
| Other sections | Dr. BAOU study-centre courses, Alumni, Placement (pointed to the official site) | A |
| Vision, mission, values | Quoted and attributed on the About page | A |
| Contact | Landline and email are deliberately NOT shown; "see the official website" with a link | rule |
| NCTE attendance norm | 80% theory / 90% practicum, marked verify | general knowledge, verify |
| Fees | Never stated as fact; demo amounts labelled | rule |
| Internship size | 10 confirmed lessons and 16 weeks are demo numbers, marked verify | demo |

## Real-institution rules
1. A persistent banner on every page: "આ બિનસત્તાવાર ડેમો કન્સેપ્ટ છે — સત્તાવાર વેબસાઇટ નથી / Unofficial demo concept — not the official website".
2. No college logo; neutral "SDS" monogram.
3. Every person (trainees, faculty, principal, trustee, mentors, staff) and every record is fictional and labelled ડેમો. No real staff or student names. Fictional phones use 90000 00xxx.
4. "Official website" link in the header and footer.
5. No NAAC grade, no fees, no landline/email.

## Roles
Visitor, Trainee (student-teacher), Faculty, Mentor teacher (cooperating school), Principal, Trustee (aggregates only), Office/clerk. Staff roles use a demo PIN 1234 for the screen lock.

## Cross-role workflows (all covered by qa/qa-flows.js)
1. Trainee lesson plan -> faculty review/approve/return -> trainee sees feedback.
2. Trainee records a lesson at the practice school -> mentor observation -> visible to trainee, faculty, principal.
3. Faculty marks attendance -> shortfall alert to principal and trainee.
4. Enquiry -> office verifies -> principal approves -> office enrols with university enrolment number.
5. Fee paid at counter -> trustee total updates.
