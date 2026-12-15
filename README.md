# SDS B.Ed College demo portal (unofficial)

A single-file demo website and role-based portal concept for Shree S. D. Shethia College of Education, Mundra (Kachchh), Gujarat.

> **આ બિનસત્તાવાર ડેમો કન્સેપ્ટ છે — સત્તાવાર વેબસાઇટ નથી.**
> This is an unofficial demo concept and not the official website. Official site: https://sdsbedcollege.org/ . It does not use the college logo (a neutral "SDS" monogram is used), shows no fees, no NAAC grade, and no landline or email.

## What it has
Public site (about, B.Ed course, admission explainer with eligibility checker, enquiry with tracking ID, faculty, facilities, notices, events, gallery, NCTE disclosure, grievance/anti-ragging/ICC) and six portals: trainee, faculty, mentor teacher, principal, trustee, office. Gujarati first with a full English mode. Guided tour at `#/tour`.

## Build and run
```
build/parts/build.sh        # joins build/parts/* into ./index.html
open index.html             # no server needed; data lives in localStorage
node qa/qa-flows.js         # five cross-role workflows + privacy checks (needs playwright)
node qa/qa-tour.js          # every role and tab, gu/en, 360/1440, screenshots to qa/shots/
```

## Fictional-data notes
All people, schools, marks, receipts, enquiries and scholarships are invented and labelled ડેમો. Phones look like 90000 00xxx. Amounts are demo values. Staff roles use the demo PIN 1234 for the screen lock. Use "Reset demo data" on the tour page to restore the seed. See `docs/00-brief.md` for facts and sources.
