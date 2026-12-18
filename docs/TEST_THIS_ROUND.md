# Business review round: what changed and how to test it

Tick each line after you have checked it.

## Home
- [ ] A rounded Airbnb-style pill that says **Search**, with the location centred under it
- [ ] **Explore categories** shows 20 categories in the PDF order, Health first, with no numbers on them
- [ ] The order is the same after you change the location to another city
- [ ] **More categories** (top right of that section) opens the full list
- [ ] At the bottom: the help card, with "Get my help card" (or "View my card" if you are a professional)

## Categories
- [ ] All categories shows "Main categories" (20), then "More categories" (35 new industries, such as Aviation, Mining and Fashion)
- [ ] There are no numbers anywhere on categories
- [ ] Opening any category shows its professions. The bottom bar (Home, Discover, Get listed, Messages, Profile) stays visible
- [ ] The back arrow works on each category page
- [ ] Search inside a category says only "Search"

## help card
- [ ] Photo box on the left; name, profession and location on the right
- [ ] help ID bottom-left with the state code, like **AP 8182 2176** (the state comes from the PIN code)
- [ ] **help Bharat** bottom-right
- [ ] No QR code, voice or "recommends" on the front

## Registration (Get listed)
- [ ] Fields, in this order: photo, full name, email, phone (+91), profession, experience, skills, about yourself, location, Continue
- [ ] Skills: type a skill and tap Add; tap a chip to remove it; at most 10
- [ ] About yourself stops at 200 characters and shows a counter
- [ ] There is **no** Aadhaar, licence or "how do you work" question
- [ ] Continue saves, and the card shows your skills and about text

## Likes (instead of reviews)
- [ ] Every profile shows its like count and a **Like** button; tap again to unlike (sign-in needed)
- [ ] There are no reviews, star ratings or "Write a review" anywhere: profile, chat, compare, notifications, website
- [ ] Discover filters: Sort by has **Most liked**; there are no rating, price or service-mode filters
- [ ] Like is a **red heart**; Save is a **bookmark** (no more heart for saving)
- [ ] Every list row shows both buttons with counts (heart and bookmark), under the person's details
- [ ] The profile shows both buttons with counts in the "Like …?" card, and the bookmark at the top saves
- [ ] A professional sees their own likes on **My page** (heart and count) and as **Total likes** on the dashboard

## Email
- [ ] Registration has an **Email address (optional)** box, with a "Use (your account email)" shortcut
- [ ] A profile with an email shows **Email** next to Chat and Number; tapping it (signed in) shows the address with **Copy**
- [ ] The website profile has **Show email**

## Removed
- [ ] A professional's profile has no prices, service area or working hours: tabs are About, Photos and Reviews only
- [ ] The back of the help card shows skills, not prices or hours
- [ ] The professional's own editor and dashboard no longer ask for prices or working hours
- [ ] There is no "People near you" section on Home, Messages, Profile, Get listed or the website home
- [ ] There is nothing about jobs anywhere: no Home card, no Discover chip, no Profile link, no "Post a job" on the dashboard
- [ ] There is no "Looking for work" option

## Look and movement
- [ ] Messages and "Available" pills and dots are black, not green
- [ ] On a phone, swiping left or right moves between Home, Discover, Messages and Profile
- [ ] The sign-in screen has a back arrow at the top left
- [ ] Every search box says only "Search"

## Website (same changes)
- [ ] Home matches the app: location, Search, Explore categories (20), More categories, help card
- [ ] The Jobs link is gone from the menu and the footer
- [ ] All categories shows main and more sections, with no numbers
- [ ] Professional sign-up is short: no prices, hours, work photos or verification steps

## Work location (state / all of India)
- [ ] My page → **Work location**: choose **Around my area**, **Across states** (pick one or more states) or **All of India**. Country shows India.
- [ ] Across states with no state picked → "Pick at least one state".
- [ ] Sign-up form step 8 is **Work location** with the same choice.
- [ ] Profile → About shows "Works around …", "Works across Telangana, Andhra Pradesh" or "Works across India" (app and website).
- [ ] Someone set to **All of India** shows up in search from any city; **Across states** shows up for searchers in those states.

## Status removed
- [ ] Dashboard has no "Right now you are" card; no Free now / Busy / Away anywhere; no "Available now" filter.
- [ ] Profile settings (professional) → **Show me in search** switch at the top.

## Ask us to add your work (app, website, iOS)
- [ ] All categories page ends with **Can't find your work? Ask us to add it**. Sends a request (sign-in needed).
- [ ] Search with no results shows the same box, pre-filled with what you typed.
- [ ] Sign-up with **Others** + your own work name also sends a request automatically.
- [ ] Asking for something already listed says it is listed; asking twice says you already asked.

## More categories tile
- [ ] Home grid ends with a **More categories** tile in the empty space (app and website).

## Insights (simpler)
- [ ] Page views chart, then **Liked you / Saved you / Chats started / Shown in search**, then **Words people searched**. No "Replied in 24h" (app and website).

## Admin page (apps/admin)
- [ ] Sign in with ADMIN_EMAIL / ADMIN_PASSWORD set on Render (account is created at API start). Team members are added under **Admins**.
- [ ] **People and places**: new people (30 days), professionals by state and city, all people by city, most listed work. Click a city to see those users.
- [ ] **Users**: type, work, location, works in, filter by city and type.
- [ ] **Category requests**: Add (pick where it goes) or Decline. Adding closes every request with the same name.
- [ ] **Categories**: grouped by sector with a People count; Add sector / Add under / Edit / Hide / Remove.
- [ ] **Remove** on a category with people shows "N people are registered under … It cannot be removed" with **Hide it instead**.

## Chat safety
- [ ] Chat header **⋯** menu: Report chat / Block (app and iOS).

## iOS app (apps/ios)
- [ ] Brought up to date with every change above. Keeps Sign in with Apple, no plans or payments sold in the app, Report/Block in chat.
