export const eventDetails = {
  title: process.env.EVENT_TITLE?.trim() || "[Add the birthday celebrant's name]",
  date: process.env.EVENT_DATE?.trim() || "[Add the event date]",
  time: process.env.EVENT_TIME?.trim() || "[Add the event time]",
  venue: process.env.EVENT_VENUE?.trim() || "[Add the venue name]",
  address: process.env.EVENT_ADDRESS?.trim() || "[Add the full venue address]",
  deadline: process.env.EVENT_RSVP_DEADLINE?.trim() || "[Add the RSVP deadline]"
};
