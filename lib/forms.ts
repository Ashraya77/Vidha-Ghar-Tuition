export const classes = ['Nursery','LKG','UKG',...Array.from({length:12},(_,i)=>String(i+1)),'Bachelor','Other'];
export const preferences = ['Male','Female','No preference'];
export type Vacancy = Record<'Vacancy ID' | 'Location' | 'Class' | 'Subjects' | 'Number of Students' | 'Tuition Time' | 'Salary' | 'Teacher Preference' | 'Tuition Period', string>;
export type Field = { name: string; type?: string; options?: string[]; optional?: boolean; placeholder?: string; autocomplete?: string };
const common: Field[] = [
  {name:'Full Name',autocomplete:'name'},
  {name:'Contact Number',type:'tel',autocomplete:'tel',placeholder:'e.g. 98XXXXXXXX'},
  {name:'Location',placeholder:'Neighborhood and ward in Pokhara'}
];
export const parentFields: Field[] = [...common,
  {name:'Class',options:classes}, {name:'Subjects',placeholder:'e.g. Mathematics and Science'},
  {name:'Number of Students',options:Array.from({length:10},(_,i)=>String(i+1))},
  {name:'Tuition Time',placeholder:'e.g. 5:00 PM – 6:30 PM'},
  {name:'Monthly Budget',type:'number'}, {name:'Teacher Preference',options:preferences},
  {name:'Tuition Period',options:['Short-term','Long-term','Exam preparation']}
];
export const tutorFields: Field[] = [...common,
  {name:'Gender',options:['Male','Female','Other','Prefer not to say']},
  {name:'Qualification',options:['Higher secondary','Bachelor studying','Bachelor completed','Master studying','Master completed','Other']},
  {name:'Experience',options:['New tutor','Less than 1 year','1–3 years','3–5 years','More than 5 years']},
  {name:'Subjects',placeholder:'Subjects you can teach'}, {name:'Classes',type:'checkboxes',options:classes},
  {name:'Available Time',placeholder:'e.g. Weekdays, 5:00 PM – 6:30 PM'}, {name:'CV Link',type:'url',optional:true,placeholder:'https://...'}
];
