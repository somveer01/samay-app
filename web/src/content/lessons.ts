// Course content from the 5 module PDFs, as in the design demo (docs/design/Main.dc.html, lessons()).
import type { Pair } from '../i18n/strings.ts';

type Role = 'student' | 'pro';

export interface Lesson {
  title: Pair;
  sub: Pair;
  intro: Pair;
  sections: { title: Pair; items: Pair[] }[];
  end: Pair;
  exercise: { label: Pair; route: string };
}

export function lessons(role: Role): Lesson[] {
  const pro = role === 'pro';
  return [
    {
      title: ['Time is Allocation', 'Time is Allocation'],
      sub: ['Aapka time kahan ja raha hai', 'Where your hours actually go'],
      intro: ['Duniya ke har insaan ke paas 24 ghante hi hote hain. Farq is baat se padta hai ki aap un 24 ghanton ko kaise use karte ho.', 'Everyone gets the same 24 hours. The difference is how you use them.'],
      sections: [
        { title: ['Do sawaal poochho', 'Ask two questions'], items: [['Yeh task kitna urgent hai?', 'How urgent is this task?'], ['Yeh task kitna important hai?', 'How important is this task?']] },
        {
          title: ['Urgent–Important Matrix', 'Urgent–Important Matrix'],
          items: [
            ['Urgent + Important: abhi karo.', 'Urgent + Important: do it right now.'],
            ['Important, urgent nahi: schedule karo aur routine mein shamil karo.', 'Important, not urgent: schedule it and make it part of your routine.'],
            ['Urgent, important nahi: dekho kitna time leta hai. Zyada time le toh shayad utna urgent nahi; bahut kam le toh khatam kar do, ya kisi aur ko do.', 'Urgent, not important: check how long it takes. If it takes long it may not be that urgent; if it’s quick, just finish it, or let someone else do it.'],
            ['Na urgent, na important: inhe poori tarah mat hatao, yeh balanced life ka hissa hain. Bas dhyan rakho ki inpar kitna time ja raha hai.', 'Neither: don’t cut these out, they’re part of a balanced life. Just notice how much time they take.']
          ]
        }
      ],
      end: ['Din ke har ghante ka record rakho taaki samajh sako tasks kitna time lete hain aur aapka time kahan jaata hai.', 'Keep a record of every hour so you can see how long tasks take and where your time goes.'],
      exercise: { label: ['Aaj ka time log bharo', 'Fill in today’s time log'], route: 'log' }
    },
    {
      title: ['Time is Energy', 'Time is Energy'],
      sub: ['4 tarah ki energy', 'The four kinds of energy'],
      intro: ['Jab hum kehte hain ki time nahi hai, toh aksar matlab hota hai ki energy nahi hai.', 'When we say we have no time, we often mean we have no energy.'],
      sections: [
        { title: ['Physical Energy', 'Physical energy'], items: [['Aap kitni achhi neend lete ho?', 'How well do you sleep?'], ['Aap kitna achha khaate ho?', 'How well do you eat?'], ['Kya aap regular exercise karte ho?', 'Do you exercise regularly?']] },
        { title: ['Emotional Energy', 'Emotional energy'], items: [['Kya aap optimistic ho?', 'Are you optimistic?'], ['Kya aapko khud par vishwas hai?', 'Do you believe in yourself?'], ['Kya aap apne emotions control kar paate ho?', 'Can you control your emotions?']] },
        { title: ['Mental Energy', 'Mental energy'], items: [['Aapke emotions ka asar kaise dikhta hai?', 'How do your emotions show up?'], ['Aapka self-talk positive hai ya negative?', 'Is your self-talk positive or negative?'], ['Kya aap emotions regulate kar sakte ho?', 'Can you regulate your emotions?']] },
        { title: ['Spiritual Energy', 'Spiritual energy'], items: [['Kya aapki strong values hain?', 'Do you have strong values you stand by?'], ['Kya aap mein integrity hai?', 'Do you have integrity?'], ['Kya aap apne commitments nibhate ho?', 'Do you keep the commitments you make to yourself?']] }
      ],
      end: ['Yeh chaaron energies milkar aapko banati hain. Chaaron high hon toh aap sabse productive hote ho. Har task ke baad poochho: kya main productive tha, aur energy kaisi thi?', 'These four energies make you who you are. When all four are high you’re at your most productive. After each task, ask: was I productive, and how was my energy?'],
      exercise: { label: ['4 Energy check karo', 'Take the energy check'], route: 'energy' }
    },
    {
      title: ['Setting Goals', 'Setting Goals'],
      sub: ['SMART goals banana', 'Writing SMART goals'],
      intro: pro
        ? ['Aksar goals koi aur set karta hai, jaise office ya family. Apne liye realistic goals khud banao.', 'Our goals are often set by someone else, like the office or family. Set realistic goals of your own.']
        : ['Aksar students ke goals koi aur set karta hai, jaise school ya parents. Apne liye realistic goals khud banao.', 'Students’ goals are often set by someone else, like school or parents. Set realistic goals of your own.'],
      sections: [
        {
          title: ['SMART ka matlab', 'What SMART means'],
          items: [
            ['S – Specific: woh details likho jo aap achieve karna chahte ho.', 'S – Specific: write down exactly what you want to achieve.'],
            ['M – Measurable: aisa criteria rakho jisse goal naap sako.', 'M – Measurable: set criteria to measure your goal.'],
            ['A – Achievable: kya aapke paas resources aur skills hain?', 'A – Achievable: do you have the resources and skills?'],
            ['R – Relevant: kya yeh aapki situation ke liye relevant hai?', 'R – Relevant: does it fit your situation?'],
            ['T – Time-bound: deadline kya hai?', 'T – Time-bound: what’s the deadline?']
          ]
        },
        {
          title: ['Example', 'Example'],
          items: pro
            ? [
                ['Goal: 6 mahine mein team lead banna.', 'Goal: become a team lead in 6 months.'],
                ['Specific: har hafte 3 ghante leadership skills aur ek certification par.', 'Specific: 3 hours a week on leadership skills and one certification.'],
                ['Measurable: har mahine 1 project lead karna.', 'Measurable: lead one project every month.'],
                ['Achievable: subah 7–8 baje, office se pehle.', 'Achievable: 7–8 am, before work.'],
                ['Relevant: agli role ke liye yeh skills zaroori hain.', 'Relevant: these skills are needed for the next role.'],
                ['Time-bound: agle appraisal tak.', 'Time-bound: by the next appraisal.']
              ]
            : [
                ['Goal: college ke dauran ek internship dhoondhna.', 'Goal: find an internship during college.'],
                ['Specific: hafte mein 4 din, 1 ghanta: resume, cover letter, applications aur LinkedIn networking.', 'Specific: 1 hour, 4 days a week on resume, cover letters, applications and LinkedIn.'],
                ['Measurable: har hafte kam se kam 5 applications, aur 1 networking event ya 2 professionals se connect.', 'Measurable: at least 5 applications a week, plus 1 networking event or 2 new contacts.'],
                ['Achievable: weekends aur college ke baad, padhai ke time ko chhede bina.', 'Achievable: weekends and after college, without cutting study time.'],
                ['Relevant: internship resume ke liye zaroori hai.', 'Relevant: an internship matters for my resume.'],
                ['Time-bound: agle 3 mahine mein internship.', 'Time-bound: secure one within 3 months.']
              ]
        }
      ],
      end: ['Goals ko chhote, achievable tasks mein todo aur aasani se poora karo.', 'Break your goals into small, achievable tasks and get them done.'],
      exercise: { label: ['Apna SMART goal likho', 'Write your SMART goal'], route: 'goals' }
    },
    {
      title: ['Building Focus', 'Building Focus'],
      sub: ['Distractions hatao, focus badhao', 'Remove distractions, build focus'],
      intro: ['Focus aapki success ka ek important factor hai.', 'Focus is a key factor in your success.'],
      sections: [
        {
          title: ['Distractions hatao', 'Remove distractions'],
          items: [
            ['Distraction notebook: kaam ke dauran koi soch aaye toh likh lo aur kaam ke baad dekho. Dimaag free rahega aur pata chalega aap aksar kya sochte ho.', 'Distraction notebook: when a thought pops up mid-task, write it down and look at it later. Your mind stays free and you learn what you usually think about.'],
            ['Social media ki time limit lagao. Yeh apps aapko lambe time tak engage rakhne ke liye bane hain.', 'Set a social media time limit. These apps are built to keep you hooked.']
          ]
        },
        {
          title: ['Pomodoro Technique', 'Pomodoro technique'],
          items: [
            ['Classic: 25 minute kaam, 5 minute break. 4 round ke baad lamba break.', 'Classic: 25 minutes of work, a 5-minute break. Take a long break after 4 rounds.'],
            pro
              ? ['Deep work: 50 minute kaam, 10 minute break, 2 round, phir 30 minute ka break.', 'Deep work: 50 minutes of work, 10-minute break, 2 rounds, then a 30-minute break.']
              : ['Student Pomodoro: 50 minute padhai, 10 minute break, 2 round, phir 30 minute ka break.', 'Student Pomodoro: 50 minutes of study, 10-minute break, 2 rounds, then a 30-minute break.'],
            ['10 minute ke break mein kuch mat padho, kuch mat dekho.', 'During the 10-minute break, don’t read or watch anything.']
          ]
        },
        {
          title: ['Mindfulness', 'Mindfulness'],
          items: [
            ['Multitasking se bacho: har task ko 100% focus do, chahe khaana ho ya kaam.', 'Avoid multitasking: give each task 100% focus, whether it’s eating or work.'],
            ['To-do list banao taaki baaki tasks dimaag mein na ghoomein.', 'Make a to-do list so pending tasks don’t crowd your mind.']
          ]
        }
      ],
      end: ['Focus badhane ki strategies aur mindful rehne ke tareeke roz practice karo.', 'Practise these focus strategies and mindful habits every day.'],
      exercise: { label: ['Pomodoro timer chalao', 'Start a Pomodoro'], route: 'focus' }
    },
    {
      title: ['Tackling Mental Barriers', 'Tackling Mental Barriers'],
      sub: ['Taal-matol aur stress se nipatna', 'Beating procrastination and stress'],
      intro: ['Woh mental barriers samjho jo tasks mein struggle karwaate hain, aur unhe kaise paar karein.', 'Understand the mental barriers that make tasks a struggle, and how to get past them.'],
      sections: [
        {
          title: ['Taal-matol ki 3 wajah', '3 reasons we procrastinate'],
          items: [
            ['Task karna nahi chahte: external pressure banao, jaise dost ko accountability partner bana lo.', 'You don’t want to do it: create outside pressure, like making a friend your accountability partner.'],
            ['Result ka darr: confidence badhao aur SMART planning se control ka ehsaas banao.', 'Fear of the result: build confidence and use SMART planning to feel in control.'],
            ['Time ka andaaza nahi: deadline door ho toh pressure nahi lagta, aur hum time kam aankte hain. SMART planning se track par raho.', 'Misjudging time: a far-off deadline brings no pressure and we underestimate tasks. Use SMART planning to stay on track.']
          ]
        },
        {
          title: ['Taal-matol se kaise niptein', 'Dealing with procrastination'],
          items: [
            ['Eat the Frog: productive hours mein sabse mushkil task pehle.', 'Eat the Frog: do the hardest task first, in your productive hours.'],
            ['Reduce Decisions: daily routine fix karo.', 'Reduce decisions: fix a daily routine.'],
            ['The Nothing Rule: task nahi karna toh kuch bhi mat karo, bas desk par baitho.', 'The Nothing Rule: if you won’t do the task, do nothing at all — just sit at your desk.'],
            ['Rule of 3: din mein 3 se zyada bade tasks nahi.', 'Rule of 3: no more than 3 big tasks a day.'],
            ['Time Batching: milte-julte tasks ek saath.', 'Time batching: group similar tasks together.']
          ]
        },
        {
          title: ['Stress Management', 'Stress management'],
          items: [
            ['Physical activity: weekdays 15 minute, weekend 30 minute exercise.', 'Physical activity: 15 minutes on weekdays, 30 on weekends.'],
            ['Social connections: dost aur family se emotional support.', 'Social connections: lean on friends and family.'],
            ['Positive environment: content aur sangat soch-samajhkar chuno.', 'Positive environment: choose your content and company with care.']
          ]
        }
      ],
      end: ['Stress aur taal-matol ke triggers samjho; yeh tareeke unhe tackle karke productivity badhate hain.', 'Know your stress and procrastination triggers; these methods help you tackle them and get more done.'],
      exercise: { label: ['Taal-matol check karo', 'Take the procrastination check'], route: 'quiz' }
    }
  ];
}
