/* Words the app speaks. Roman Urdu first, English beside it.
   Tadabbur cards point to ayat by reference. The ayah text and translations always come from the Quran data,
   and the questions are prompts to think, not explanations of the verse. */
(function (root) {
  'use strict';

  var TAGLINES = [
    ['Ek ayah roz.', 'Neki mein aage barho.'],
    ['Chhota qadam, pakki aadat.', 'Aaj ka sabaq abhi.'],
    ["Quran se ta'alluq,", 'roz thora thora.'],
    ['Muqabla neki mein,', 'saathi ke saath.']
  ];

  /* The words people race to, from Al-Baqarah 2:148. Matched inside the ayah text, so the spelling is never retyped. */
  var MOTTO = {
    ref: [2, 148], ur: 'Neki mein aage barho', en: 'Compete in righteousness',
    /* Returns the two words "so race to the good things" from the ayah, found by their letters. */
    pick: function (ar) {
      var words = ar.split(' '), base = function (w) { return w.replace(/[^\u0621-\u063A\u0641-\u064A\u0671]/g, ''); };
      for (var i = 0; i < words.length - 1; i++) if (/^\u0641\u0671?\u0633\u062A\u0628\u0642/.test(base(words[i]))) return words[i] + ' ' + words[i + 1].replace(/[\u06D6-\u06ED]+$/, '');
      return '';
    }
  };

  var MOODS = [
    { id: 'anxious', ur: 'Pareshan', en: 'Anxious' },
    { id: 'sabr', ur: 'Sabr', en: 'Hard times' },
    { id: 'shukr', ur: 'Shukr', en: 'Grateful' },
    { id: 'lost', ur: 'Rahnumai', en: 'Seeking guidance' },
    { id: 'forgive', ur: 'Maafi', en: 'Seeking forgiveness' },
    { id: 'lonely', ur: 'Tanhai', en: 'Lonely' },
    { id: 'hope', ur: 'Umeed', en: 'Losing hope' },
    { id: 'anger', ur: 'Ghussa', en: 'Angry' },
    { id: 'family', ur: 'Ghar walay', en: 'Family' },
    { id: 'ramadan', ur: 'Ramadan', en: 'Ramadan' },
    { id: 'quran', ur: 'Quran se ta\'alluq', en: 'My Quran habit' }
  ];

  var CARDS = [
    { ref: [13, 28], m: ['anxious', 'lonely'], ur: 'Aaj dil ko sukoon kis cheez mein milta hai? Paanch minute sirf zikr ko do.', en: 'What gives your heart rest today? Give five quiet minutes to dhikr.' },
    { ref: [2, 286], m: ['anxious', 'sabr'], ur: 'Kaun si zimmedari bhaari lag rahi hai? Is ayah ko usi ke saath rakh kar parho.', en: 'Which burden feels heavy today? Read this ayah with it in mind.' },
    { ref: [65, 3], m: ['anxious'], ur: 'Aaj kaun si fikar Allah ke supurd karni hai? Ek line mein likh do.', en: 'What worry can you hand over to Allah today? Write it in one line.' },
    { ref: [94, 5], m: ['sabr', 'hope'], ur: 'Kis mushkil ke baad aasani aayi thi? Woh waqt yaad karo.', en: 'Recall a hardship in your past that was followed by ease.' },
    { ref: [2, 153], m: ['sabr'], ur: 'Sabr aur namaz: aaj kaun si namaz zyada dhyan se parh sakte ho?', en: 'Patience and prayer: which salah can you pray with more focus today?' },
    { ref: [2, 155], m: ['sabr'], ur: 'Aazmaish ne kya sikhaya? Jo kho gaya, uske badle kya mila?', en: 'What has a test taught you? What did you gain in its place?' },
    { ref: [12, 86], m: ['sabr', 'lonely'], ur: 'Apna gham kis se kehte ho? Aaj Allah se baat karke dekho.', en: 'Who do you take your sorrow to? Try telling Allah today.' },
    { ref: [14, 7], m: ['shukr'], ur: 'Aaj teen naimatein likho jinhein tum aam samajhte ho.', en: 'Write three blessings you usually take for granted.' },
    { ref: [55, 13], m: ['shukr'], ur: 'Is hafte kis naimat ka shukar adaa karna reh gaya?', en: 'Which blessing have you not thanked Allah for this week?' },
    { ref: [16, 18], m: ['shukr'], ur: 'Sirf aaj ki paanch naimatein ginne ki koshish karo. Kya ginti poori hoti hai?', en: 'Try counting just today’s blessings. Can you finish?' },
    { ref: [39, 53], m: ['forgive', 'hope'], ur: 'Kaun sa gunah dil par bojh hai? Aaj istighfar ke saath use Allah ke saamne rakh do.', en: 'Which sin weighs on your heart? Bring it to Allah with istighfar today.' },
    { ref: [4, 110], m: ['forgive'], ur: 'Tauba mein deri kyun? Aaj ek chhoti si tauba shuru karo.', en: 'Why delay repentance? Begin with one small act today.' },
    { ref: [1, 6], m: ['lost'], ur: 'Aaj kis faisle mein hidayat chahiye? Surah Fatiha ke saath dua karo.', en: 'Which decision needs guidance today? Pray with Al-Fatihah.' },
    { ref: [29, 69], m: ['lost'], ur: 'Raah ki taraf aaj kaun sa chhota qadam utha sakte ho?', en: 'What small step can you take toward the path today?' },
    { ref: [20, 114], m: ['lost', 'quran'], ur: 'Aaj kya seekhna hai? Dua karo: Rabbi zidni ilma.', en: 'What will you learn today? Make the dua: Rabbi zidni ilma.' },
    { ref: [2, 186], m: ['lonely'], ur: 'Kya aaj tum ne Allah se seedha maanga? Likh do kya maanga.', en: 'Did you ask Allah directly today? Write what you asked.' },
    { ref: [50, 16], m: ['lonely'], ur: 'Akelay pan mein bhi Woh qareeb hai. Aaj yeh khud ko kaise yaad dilaoge?', en: 'Even in loneliness He is near. How will you remind yourself today?' },
    { ref: [12, 87], m: ['hope'], ur: 'Kis baat se umeed toot rahi hai? Is ayah ko usi baat ke saamne rakho.', en: 'Where are you losing hope? Place this ayah beside it.' },
    { ref: [3, 134], m: ['anger'], ur: 'Aaj ghusse ki ek ghadi yaad karo. Maaf karna kaisa hota?', en: 'Recall a moment of anger today. What would forgiving look like?' },
    { ref: [41, 34], m: ['anger'], ur: 'Kis ki sakhti ka jawab aaj narmi se de sakte ho?', en: 'Whose harshness can you answer with kindness today?' },
    { ref: [30, 21], m: ['family'], ur: 'Ghar mein kis ke liye aaj narmi aur muhabbat ka ek kaam karoge?', en: 'Whom at home will you show mercy and affection today?' },
    { ref: [25, 74], m: ['family'], ur: 'Apne ghar walon ke liye teen duayein likh do.', en: 'Write three duas for your family.' },
    { ref: [2, 183], m: ['ramadan'], ur: 'Rozay se kaun si ek aadat seekh kar aage le jaoge?', en: 'Which one habit from fasting will you keep after Ramadan?' },
    { ref: [2, 185], m: ['ramadan', 'quran'], ur: 'Ramadan aur Quran ka rishta: is mahine Quran ko kitna waqt doge?', en: 'Ramadan and the Quran: how much time will you give it this month?' },
    { ref: [97, 3], m: ['ramadan'], ur: 'Hazaar mahine se behtar raat: us raat ke liye tumhari dua kya hogi?', en: 'A night better than a thousand months: what will your dua be?' },
    { ref: [3, 133], m: ['ramadan', 'lost'], ur: 'Maghfirat ki taraf daud: aaj kaun si neki sab se pehle karoge?', en: 'Race to forgiveness: which good deed will you do first today?' },
    { ref: [2, 148], m: ['quran', 'ramadan'], ur: 'Neki mein aage barho: aaj aisi kaun si neki hai jo kisi ke kehne se pehle kar do?', en: 'Race to good: what good deed can you do before anyone has to ask?' },
    { ref: [73, 4], m: ['quran'], ur: 'Aaj Quran ko tartil se parho: ek ayah, aahista aahista.', en: 'Read the Quran slowly today: one ayah, with measure.' },
    { ref: [17, 9], m: ['quran'], ur: 'Is Quran se aaj kaun si raah mili? Ek ayah chun kar likh lo.', en: 'What direction did the Quran give you today? Pick one ayah and write it.' },
    { ref: [54, 17], m: ['quran'], ur: 'Quran yaad karne ke liye aasaan kiya gaya hai. Shuru karne mein rukawat kya hai?', en: 'The Quran has been made easy to remember. What stops you from starting?' }
  ];

  var DUAS = {
    niyyat: { eyebrow: 'Sehri ka waqt', title: 'Roze ki niyyat', ar: 'وَبِصَوْمِ غَدٍ نَّوَيْتُ مِنْ شَهْرِ رَمَضَانَ', tr: 'Wa bisawmi ghadin nawaytu min shahri Ramadan', en: 'I intend to fast tomorrow in the month of Ramadan.' },
    iftar: { eyebrow: 'Iftar ka waqt', title: 'Iftar ki dua', ar: 'اللَّهُمَّ لَكَ صُمْتُ وَبِكَ آمَنْتُ وَعَلَى رِزْقِكَ أَفْطَرْتُ', tr: 'Allahumma laka sumtu wa bika aamantu wa ala rizqika aftartu', en: 'O Allah, for You I fasted, in You I believed, and with Your provision I broke my fast.' },
    qadr: { eyebrow: 'Aakhri ashra', title: 'Laylatul Qadr ki dua', ar: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي', tr: 'Allahumma innaka afuwwun tuhibbul afwa fa-fu anni', ur: 'اے اللہ! بے شک تو معاف کرنے والا ہے، معافی کو پسند کرتا ہے، پس مجھے معاف فرما دے۔', en: 'O Allah, You are Forgiving and love forgiveness, so forgive me.' }
  };


  /* The hadith behind the counter, in words that do not claim more than it says. */
  var HASANAAT_NOTE = 'A hadith narrated by at-Tirmidhi says that whoever reads a letter of the Book of Allah earns a good deed, and each good deed is multiplied by ten. Sabaq counts the written Arabic letters of each ayah you mark as read and multiplies by ten. It is a gentle encouragement, not a measure of reward. Only Allah knows what He accepts, so read with sincerity and with understanding.';


  /* ---------- hifazat: protecting your hasanaat ---------- */
  var GUARD = [
    { id: 'tongue', ur: 'Zubaan ki hifazat', d: 'Ghibat, chughli, jhoot, gaali se bacha', en: 'Guarded my tongue from backbiting, lies and insults' },
    { id: 'gaze', ur: 'Nazar ki hifazat', d: 'Haram dekhne se nazar jhukayi', en: 'Lowered my gaze from what is forbidden' },
    { id: 'niyyat', ur: 'Niyyat taza ki', d: 'Dikhawe nahi, sirf Allah ke liye', en: 'Renewed my intention for Allah alone, not for show' },
    { id: 'favour', ur: 'Ehsan nahi jataya', d: 'Kisi ko tana ya taklif nahi di', en: 'Did not remind anyone of my favours or hurt them' },
    { id: 'anger', ur: 'Gusse par qaboo', d: 'Gusse mein kisi par zulm nahi kiya', en: 'Controlled my anger and wronged no one' },
    { id: 'rights', ur: 'Haqooq ada kiye', d: 'Kisi ka haq ya amanat nahi dabayi', en: 'Gave people their rights and kept trusts' },
    { id: 'parents', ur: 'Waaldain ka adab', d: 'Waaldain se battameezi ya nafarmani nahi ki', en: 'Was not rude or disobedient to my parents' }
  ];
  var ISTIGHFAR = { target: 100, ar: 'أَسْتَغْفِرُ اللَّهَ', ur: 'Astaghfirullah', en: 'I seek forgiveness from Allah', src: 'Sahih Muslim 2702: the Prophet ﷺ sought forgiveness a hundred times a day.' };
  var HIFAZAT = {
    intro: 'Neki karna aasan hai, usay sambhal kar rakhna mushkil. Sabaq ke hasanaat tumhari koshish ka hissa hain, lekin asli hisaab Allah ke paas hai. Is liye roz sone se pehle apna muhasaba karo aur gunah se bachte raho.',
    muflis: { ur: 'Sab se bara muflis', en: 'The truly bankrupt person is the one who comes on the Day of Judgement with prayer, fasting and zakat, but also having insulted, slandered, wronged and hurt others. Each wronged person is given from his good deeds, and if they run out, their sins are placed on him.', src: 'Sahih Muslim 2581' },
    thawban: { ur: 'Pahaad jaisi neekiyan, ghubaar ban jaengi', en: 'It was narrated from Thawban that the Prophet (ﷺ) said: “I certainly know people of my nation who will come on the Day of Resurrection with good deeds like the mountains of Tihamah, but Allah will make them like scattered dust.” Thawban said: “O Messenger of Allah, describe them to us and tell us more, so that we will not become of them unknowingly.” He said: “They are your brothers and from your race, worshipping at night as you do, but they will be people who, when they are alone, transgress the sacred limits of Allah.”', lesson: 'Sabaq: tanhai mein bhi Allah ki hudood na todo. Wahi neki ki asli hifazat hai.', src: 'Sunan Ibn Majah 4245' },
    rules: [
      { ur: 'Ehsan jata kar neki zaya mat karo', en: 'Do not cancel your charity by reminding people of it or hurting them.', ref: [2, 264] },
      { ur: 'Ghibat se bacho, yeh bhai ka gosht khane jaisa hai', en: 'Do not backbite one another. Would one of you like to eat the flesh of his dead brother?', ref: [49, 12] },
      { ur: 'Zubaan ki ek baat bhi jahannam ka sabab ban sakti hai', en: 'A man may say a word without thinking, and it drops him into the Fire further than the distance between east and west.', src: 'Sahih al-Bukhari 6477, Sahih Muslim 2988' },
      { ur: 'Dikhawe wali ibadat par sakht waeed hai', en: 'Woe to those who pray but are heedless of their prayer, those who make show of it.', ref: [107, 4], more: [107, 6] },
      { ur: 'Buraai ke baad foran neki karo, woh usay mita deti hai', en: 'Certainly, good deeds do away with misdeeds.', ref: [11, 114] },
      { ur: 'Tawbah karo, Allah ki rehmat se mayoos na ho', en: 'Say: O My servants who have transgressed against themselves, do not despair of the mercy of Allah.', ref: [39, 53] }
    ],
    tawbah: ['Gunah foran chhor do', 'Dil se sharminda ho', 'Aaindah na karne ka pakka irada karo', 'Agar kisi ka haq tha to woh lauta do ya maafi maango']
  };
  /* kabair: widely listed major sins. refs are Quran ayat; src is a hadith where one is commonly cited. */
  var KABAIR = {
    ref: [4, 31],
    note: 'Yeh woh gunah hain jin ke baare mein Quran ya hadees mein sakht wa\'eed aayi hai. Fehrist mashhoor hadees (Bukhari 2766, Muslim 89, Bukhari 2654) aur imam Zahabi ki al-Kabair se li gayi hai. Ulama ke darmiyan tadaad par ikhtilaf hai, is liye ise mukammal na samjho.',
    items: [
      { ur: 'Shirk', en: 'Associating partners with Allah', refs: [[4, 48], [4, 116], [31, 13]], src: 'Bukhari 2654: the greatest of the major sins' },
      { ur: 'Walidain ki nafarmani', en: 'Disobeying parents', refs: [[17, 23], [31, 14]], src: 'Bukhari 2654, 5976' },
      { ur: 'Jhooti gawahi aur jhoot', en: 'False testimony and lying', refs: [[22, 30], [25, 72]], src: 'Bukhari 2654' },
      { ur: 'Na haq qatl', en: 'Unjust killing', refs: [[4, 93], [17, 33], [5, 32]], src: 'Bukhari 2766' },
      { ur: 'Jadoo', en: 'Sorcery', refs: [[2, 102]], src: 'Bukhari 2766' },
      { ur: 'Sood (riba)', en: 'Usury / interest', refs: [[2, 275], [2, 278], [2, 279]], src: 'Bukhari 2766' },
      { ur: 'Yateem ka maal khana', en: 'Consuming the wealth of orphans', refs: [[4, 10], [4, 2]], src: 'Bukhari 2766' },
      { ur: 'Jang ke maidan se bhaagna', en: 'Fleeing from the battlefield', refs: [[8, 15], [8, 16]], src: 'Bukhari 2766' },
      { ur: 'Pakdaman momina par tohmat', en: 'Slandering chaste believing women', refs: [[24, 23], [24, 4]], src: 'Bukhari 2766' },
      { ur: 'Zina', en: 'Unlawful sexual relations', refs: [[17, 32], [25, 68]], src: '' },
      { ur: 'Namaz chhorna', en: 'Abandoning the prayer', refs: [[19, 59], [74, 42], [74, 43]], src: 'Muslim 82' },
      { ur: 'Zakat na dena', en: 'Withholding zakat', refs: [[9, 34], [3, 180]], src: '' },
      { ur: 'Chori', en: 'Theft', refs: [[5, 38]], src: '' },
      { ur: 'Sharab, nasha aur jua', en: 'Intoxicants and gambling', refs: [[5, 90]], src: '' },
      { ur: 'Takabbur', en: 'Arrogance', refs: [[31, 18], [16, 23]], src: 'Muslim 91' },
      { ur: 'Riya (dikhawa)', en: 'Showing off in worship', refs: [[107, 4], [107, 6], [4, 142]], src: 'Ahmad 23630: the minor shirk' },
      { ur: 'Ghibat aur chughli', en: 'Backbiting and spreading tales', refs: [[49, 12], [104, 1]], src: 'Bukhari 6056' },
      { ur: 'Qata rehmi', en: 'Cutting off family ties', refs: [[47, 22], [47, 23], [13, 25]], src: 'Bukhari 5984' },
      { ur: 'Dhoka aur khayanat', en: 'Cheating and betraying trust', refs: [[3, 161], [8, 27]], src: 'Muslim 101' },
      { ur: 'Zulm', en: 'Oppression and wronging others', refs: [[42, 42], [14, 42]], src: '' },
      { ur: 'Khudkushi', en: 'Taking one\'s own life', refs: [[4, 29]], src: 'Bukhari 5778' },
      { ur: 'Allah ki rehmat se mayoosi', en: 'Despairing of Allah\'s mercy', refs: [[39, 53], [12, 87]], src: '' }
    ]
  };

  var API = { GUARD: GUARD, ISTIGHFAR: ISTIGHFAR, HIFAZAT: HIFAZAT, KABAIR: KABAIR, TAGLINES: TAGLINES, MOTTO: MOTTO, MOODS: MOODS, CARDS: CARDS, DUAS: DUAS, HASANAAT_NOTE: HASANAAT_NOTE };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Content = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
