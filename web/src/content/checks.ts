import type { Pair } from '../i18n/strings.ts';

type Role = 'student' | 'pro';

/** Activity 5 questions with the sheet's feedback for a Yes / No answer. */
export const QUIZ: { q: Pair; yes: Pair; no: Pair }[] = [
  {
    q: ['Kya yeh task sirf isliye kar rahe ho kyunki kisi ne ise important bataya?', 'Am I doing this only because someone said it’s important?'],
    yes: ['Motivation kam ho sakti hai. Accountability partner banao, fixed schedule aur routine rakho.', 'You may lack motivation. Get an accountability partner and set a fixed schedule and routine.'],
    no: ['Achha hai, wajah aapki apni hai. Pehla chhota step aaj hi lo.', 'Good, the reason is your own. Take the first small step today.']
  },
  {
    q: ['Kya yeh task aapke liye important hai?', 'Is this task important to me?'],
    yes: ['Perfectionism ya result ka darr ho sakta hai. SMART goal banao aur task ko chhote hisson mein todo.', 'It may be perfectionism or fear of the outcome. Set a SMART goal and break the task down.'],
    no: ['Motivation kam hai. External pressure banao, jaise accountability partner.', 'Motivation is low. Create outside pressure, like an accountability partner.']
  },
  {
    q: ['Agar yeh poora na hua toh kya doosre disappoint honge?', 'Will others be disappointed if I don’t finish it?'],
    yes: ['Result ka darr ho sakta hai. SMART goal se control banao aur kareebi logon se baat karo.', 'You may fear the outcome. Use SMART goals to feel in control and talk to people close to you.'],
    no: ['Yeh pressure kam hai. Apni deadline khud set karo.', 'Less pressure here. Set your own deadline.']
  },
  {
    q: ['Kya aapke paas zaroorat se zyada time hai?', 'Do I have more time than I need?'],
    yes: ['Aap time kam aank rahe ho. Realistic schedule banao, task todo aur har sub-task ki timeline rakho.', 'You’re likely underestimating it. Make a realistic schedule, break the task down and give each part a timeline.'],
    no: ['Time kam hai: Eat the Frog aur Pomodoro se abhi shuru karo.', 'Time is short: start now with Eat the Frog and a Pomodoro.']
  },
  {
    q: ['Kya yeh task mushkil hoga?', 'Will this task be difficult?'],
    yes: ['Ise chhote hisson mein todo, schedule banao aur zaroorat ho toh madad maango.', 'Break it into smaller parts, schedule it, and ask for help if you need it.'],
    no: ['Time batching se aise aasaan tasks ek saath nipta do.', 'Batch easy tasks like this together.']
  }
];

/** Module 2: four energies, three yes/no questions each. Item key: `${energy}-${question}`. */
export const ENERGY: { name: Pair; questions: Pair[] }[] = [
  { name: ['Physical Energy', 'Physical energy'], questions: [['Kya aap achhi neend lete ho?', 'Do you sleep well?'], ['Kya aap achha khaate ho?', 'Do you eat well?'], ['Kya aap regular exercise karte ho?', 'Do you exercise regularly?']] },
  { name: ['Emotional Energy', 'Emotional energy'], questions: [['Kya aap optimistic ho?', 'Are you optimistic?'], ['Kya aapko khud par vishwas hai?', 'Do you believe in yourself?'], ['Kya aap emotions control kar paate ho?', 'Can you control your emotions?']] },
  { name: ['Mental Energy', 'Mental energy'], questions: [['Kya aap samajhte ho emotions ka asar kaise dikhta hai?', 'Do you notice how your emotions show up?'], ['Kya aapka self-talk positive hai?', 'Is your self-talk positive?'], ['Kya aap emotions regulate kar sakte ho?', 'Can you regulate your emotions?']] },
  { name: ['Spiritual Energy', 'Spiritual energy'], questions: [['Kya aapki strong values hain?', 'Do you have strong values?'], ['Kya aap mein integrity hai?', 'Do you have integrity?'], ['Kya aap apne commitments nibhate ho?', 'Do you keep your commitments?']] }
];

export const ENERGY_TIPS: Pair[] = [
  ['Neend, khaana aur roz 15 minute exercise par dhyan do.', 'Focus on sleep, food and 15 minutes of exercise a day.'],
  ['Apni chhoti jeet likho aur doston se baat karo; confidence badhega.', 'Write down small wins and talk to friends; it builds confidence.'],
  ['Negative self-talk pakdo aur use positive line se badlo.', 'Catch negative self-talk and replace it with a kinder line.'],
  ['Apne liye kiye commitments chhote rakho aur unhe poora karo.', 'Keep the promises you make to yourself small, and keep them.']
];

/** Modules 4 + 5 techniques. group: 0 procrastination, 1 focus, 2 stress. */
export const TECHNIQUES: { name: Pair; group: 0 | 1 | 2; how: Pair }[] = [
  { name: ['Eat the Frog', 'Eat the Frog'], group: 0, how: ['Productive hours mein sabse pehle woh task karo jise aap avoid kar rahe ho.', 'In your productive hours, first do the task you’ve been avoiding.'] },
  { name: ['Rule of 3', 'Rule of 3'], group: 0, how: ['Din mein 3 se zyada bade tasks schedule mat karo. 2 kam lagte hain, 4 overwhelm karte hain.', 'Schedule no more than 3 big tasks a day. Two feels too few, four is overwhelming.'] },
  { name: ['The Nothing Rule', 'The Nothing Rule'], group: 0, how: ['Scheduled task nahi karna? Toh kuch bhi mat karo. Na padho, na so, bas desk par baitho.', 'Not doing the scheduled task? Then do nothing: no reading, no napping, just sit at your desk.'] },
  { name: ['Reduce Decisions', 'Reduce decisions'], group: 0, how: ['Daily routine fix karo taaki chhote-chhote decisions ka load kam ho.', 'Fix a daily routine so small decisions stop draining you.'] },
  { name: ['Time Batching', 'Time batching'], group: 0, how: ['Milte-julte tasks ek hi time slot mein karo, jaise subah ke saare kaam ek saath.', 'Do similar tasks in one slot, like all your morning routine at once.'] },
  { name: ['Mindfulness', 'Mindfulness'], group: 1, how: ['Multitasking se bacho. Har task ko 100% dhyan do aur to-do list banao.', 'Avoid multitasking. Give each task full attention and keep a to-do list.'] },
  { name: ['Physical Activity', 'Physical activity'], group: 2, how: ['Weekdays par kam se kam 15 minute, weekend par 30 minute exercise.', 'At least 15 minutes of exercise on weekdays, 30 on weekends.'] },
  { name: ['Social Connections', 'Social connections'], group: 2, how: ['Dost aur family ke saath waqt bitao. Emotional support anxiety kam karta hai.', 'Spend time with friends and family. Emotional support eases anxiety.'] },
  { name: ['Positive Environment', 'Positive environment'], group: 2, how: ['Jo content dekhte ho aur jinke saath rehte ho, uske prati conscious raho.', 'Be mindful of the content you consume and the people around you.'] }
];

export const TECHNIQUE_GROUPS: Pair[] = [['Taal-matol', 'Procrastination'], ['Focus', 'Focus'], ['Stress', 'Stress']];

// ---------- Weekly schedule (Activity 10) ----------

export const WEEK_SLOTS: { label: string; hours: number }[] = [
  { label: '12–6 am', hours: 6 }, { label: '6–8 am', hours: 2 }, { label: '8 am–2 pm', hours: 6 }, { label: '2–4 pm', hours: 2 },
  { label: '4–6 pm', hours: 2 }, { label: '6–8 pm', hours: 2 }, { label: '8–10 pm', hours: 2 }, { label: '10 pm–12', hours: 2 }
];

export const DAYS: Pair[] = [['Som', 'Mon'], ['Mang', 'Tue'], ['Budh', 'Wed'], ['Guru', 'Thu'], ['Shuk', 'Fri'], ['Shani', 'Sat'], ['Ravi', 'Sun']];

export const weekCategories = (role: Role): Pair[] =>
  role === 'pro'
    ? [['Wellness', 'Wellness'], ['Goals', 'Goals'], ['Office ka kaam', 'Office work'], ['Meetings', 'Meetings'], ['Skill seekhna', 'Skill learning'], ['Ghar ke kaam', 'House chores'], ['Family / Social', 'Family / Social'], ['Neend', 'Sleep'], ['Other', 'Other']]
    : [['Wellness', 'Wellness'], ['Goals', 'Goals'], ['School / College', 'School / College'], ['Assignments', 'Assignments'], ['Personal Projects', 'Personal projects'], ['Ghar ke kaam', 'House chores'], ['Social', 'Social'], ['Neend', 'Sleep'], ['Other', 'Other']];

// ---------- SMART goals (Activities 3 + 10) ----------

export const SMART: { key: 's' | 'm' | 'a' | 'r' | 't'; letter: string; name: string; hint: Pair }[] = [
  { key: 's', letter: 'S', name: 'Specific', hint: ['Kya haasil karna hai? Kyun zaroori hai? Kaun shamil hai? Kahan hoga?', 'What do I want to accomplish? Why does it matter? Who is involved? Where?'] },
  { key: 'm', letter: 'M', name: 'Measurable', hint: ['Kaise pata chalega ki goal poora hua? Criteria kya hai?', 'How will I know I’ve reached it? What are the criteria?'] },
  { key: 'a', letter: 'A', name: 'Achievable', hint: ['Kya mere paas time aur resources hain? Unhe kaise use karunga?', 'Do I have the time and resources? How will I use them?'] },
  { key: 'r', letter: 'R', name: 'Relevant', hint: ['Yeh goal abhi mere liye kyun zaroori hai?', 'Why is this goal important to me right now?'] },
  { key: 't', letter: 'T', name: 'Time-bound', hint: ['Kab tak poora karna hai?', 'When do I want to achieve it by?'] }
];

/** Example placeholders from the Excel sample sheets. */
export const goalExamples = (role: Role): Record<'primary' | 'balance', Record<'main' | 's' | 'm' | 'a' | 'r' | 't', Pair>> => ({
  primary: role === 'pro'
    ? {
        main: ['Jaise: 6 mahine mein team lead banna', 'e.g. Become a team lead in 6 months'],
        s: ['Jaise: har hafte 3 ghante leadership skills aur ek certification', 'e.g. 3 hours a week on leadership skills and one certification'],
        m: ['Jaise: har mahine 1 project lead karna', 'e.g. Lead one project every month'],
        a: ['Jaise: subah 7–8 baje, office se pehle', 'e.g. 7–8 am, before work'],
        r: ['Jaise: agli role ke liye yeh skills zaroori hain', 'e.g. These skills are needed for the next role'],
        t: ['Jaise: agle appraisal tak', 'e.g. By the next appraisal']
      }
    : {
        main: ['Jaise: Physics ka grade sudhaarna', 'e.g. Improve my Physics grade'],
        s: ['Jaise: roz 1 ghanta Physics, concepts aur past papers', 'e.g. Study Physics 1 hour daily: concepts and past papers'],
        m: ['Jaise: har Friday practice quiz', 'e.g. A practice quiz every Friday'],
        a: ['Jaise: 30 minute se shuru, har hafte 10 minute badhao', 'e.g. Start with 30 minutes, add 10 each week'],
        r: ['Jaise: overall grade aur confidence badhega', 'e.g. It lifts my overall grade and confidence'],
        t: ['Jaise: 6 hafte mein average score 20% upar', 'e.g. Raise my average score by 20% in 6 weeks']
      },
  balance: {
    main: ['Jaise: regular workout karke fit hona', 'e.g. Work out regularly to get fit'],
    s: ['Jaise: cardio aur strength dono', 'e.g. A mix of cardio and strength'],
    m: ['Jaise: hafte mein 4 baar, 45 minute', 'e.g. 4 times a week, 45 minutes'],
    a: ['Jaise: 2 cardio + 2 strength session se shuru', 'e.g. Start with 2 cardio + 2 strength sessions'],
    r: ['Jaise: energy aur health badhegi', 'e.g. More energy and better health'],
    t: ['Jaise: agle 3 mahine tak, phir review', 'e.g. For the next 3 months, then review']
  }
});
