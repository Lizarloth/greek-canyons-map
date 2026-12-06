# Ρύθμιση Supabase για τα check-in

Τα check-in (αναφορές κατάστασης από όσους κατέβηκαν πρόσφατα ένα φαράγγι) αποθηκεύονται σε δωρεάν βάση Supabase. Η σύνδεση γίνεται με λογαριασμό Google, ώστε να μη χρειάζεται δικός μας email server (το δωρεάν email του Supabase στέλνει μόνο 2 email την ώρα και μόνο σε μέλη της ομάδας).

Κάθε αναφορά μένει **σε αναμονή** μέχρι να την εγκρίνει ένας admin από τη σελίδα `admin.html`.

## 1. Λογαριασμός και project

1. Μπες στο https://supabase.com και κάνε εγγραφή (δωρεάν).
2. **New project**: όνομα π.χ. `greek-canyons`, region **Central EU (Frankfurt)**, plan Free.
3. Κράτα κάπου το Database password (δεν θα το χρειαστούμε στο site).

## 2. Πίνακες και κανόνες

1. Αριστερά **SQL Editor** → New query.
2. Επικόλλησε όλο το αρχείο `supabase/schema.sql` και πάτα **Run**.
   Μπορεί να ξανατρέξει χωρίς πρόβλημα.

## 3. Διευθύνσεις του site

**Authentication → URL Configuration**
- Site URL: `https://lizarloth.github.io/greek-canyons-map/`
- Redirect URLs → Add: `https://lizarloth.github.io/greek-canyons-map/**`

## 4. Σύνδεση με Google

1. Στο Supabase: **Authentication → Sign In / Providers → Google**. Αντέγραψε το **Callback URL** (μοιάζει με `https://xxxx.supabase.co/auth/v1/callback`).
2. Στο https://console.cloud.google.com : φτιάξε project (π.χ. `greek-canyons`).
3. **APIs & Services → OAuth consent screen** (Google Auth Platform): User type **External**, όνομα εφαρμογής, email υποστήριξης. Στο **Audience** πάτα **Publish app** ώστε να μπορεί να συνδεθεί οποιοσδήποτε.
4. **Clients → Create client** → τύπος **Web application**:
   - Authorized JavaScript origins: `https://lizarloth.github.io`
   - Authorized redirect URIs: το Callback URL από το βήμα 1.
5. Αντέγραψε **Client ID** και **Client secret** πίσω στο Supabase (Google provider), ενεργοποίησέ το και **Save**.

## 5. Στείλε μου τα κλειδιά

**Project Settings → API Keys** (ή Data API):
- **Project URL** (`https://xxxx.supabase.co`)
- **Publishable key** (`sb_publishable_...`, ή το παλιό `anon` key)

⚠️ **Ποτέ** το `secret` / `service_role` key. Αυτό δίνει πλήρη πρόσβαση στη βάση και δεν μπαίνει ποτέ στο site.

Τα δύο αυτά μπαίνουν στο `config.js`. Το publishable key είναι φτιαγμένο για να είναι δημόσιο: την ασφάλεια την κάνουν οι κανόνες (RLS) του `schema.sql`.

## 6. Κάνε τον εαυτό σου admin

1. Άνοιξε το site, πάτα σε ένα φαράγγι «Το κατέβηκα: κάνε check-in» και συνδέσου με Google μία φορά.
2. Στο SQL Editor τρέξε (με το δικό σου email):
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'TO_EMAIL_SOU@gmail.com';
   ```
3. Για άλλους admins: να συνδεθούν μία φορά και τρέχεις το ίδιο με το email τους.

## 7. Έγκριση αναφορών

`https://lizarloth.github.io/greek-canyons-map/admin.html`
Σύνδεση με Google → καρτέλα «Σε αναμονή» → Έγκριση / Απόρριψη / Διαγραφή.

## Όρια και κανόνες

- Μόνο συνδεδεμένοι χρήστες κάνουν check-in, το πολύ 5 ανά 24 ώρες.
- Έως 4 φωτογραφίες, μικραίνουν αυτόματα (1600px), έως 5 MB η καθεμία.
- Κανένα φαράγγι δεν χαρακτηρίζεται «ασφαλές». Οι αναφορές είναι ενδεικτικές.
- Δωρεάν πλάνο Supabase: 500 MB βάση, 1 GB φωτογραφίες. Ένα project που δεν έχει κίνηση για 7 μέρες κάνει παύση· το ξαναξυπνάς από το dashboard.
