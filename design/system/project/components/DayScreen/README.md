# DayScreen

One whole day of the trip: a poster naming where you sleep tonight, a sheet of the facts you need, and the tab bar.

**Provide:** the day's date and its index in the trip; tonight's stay (or none, on the last day); today's legs; and whether the day is a travel day. Choose the terrain from tonight's place and the palette from the rules in the README.

**Order in the sheet:** a travel day shows TODAY'S JOURNEY first and the stay second. A rest day shows a CalmBlock, then the stay, then TOMORROW if tomorrow moves. The last day shows only the journey home.

- Do open Now on today's DayScreen, in the trip's timezone.
- Do page to the neighbouring days with the DayPager.
- Don't put the stay above the journey on a travel day.
- Don't add sections beyond these — saved places and documents will get their own components.
