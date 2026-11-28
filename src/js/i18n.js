// Translations: [Arabic, Kurdish Sorani, Kurdish Badini, English]
export const LANGS = [
  { code: 'ar', name: 'العربية', dir: 'rtl' },
  { code: 'ckb', name: 'کوردیی سۆرانی', dir: 'rtl' },
  { code: 'kmr', name: 'کوردیا بادینی', dir: 'rtl' },
  { code: 'en', name: 'English', dir: 'ltr' },
];

const T = {
  appName: ['ميزان', 'میزان', 'میزان', 'Mizan'],
  tagline: ['الواردات والمصاريف', 'داهات و خەرجی', 'داهات و خەرجی', 'Income and expenses'],
  cur: ['د.ع', 'د.ع', 'د.ع', 'IQD'],

  // navigation
  navDashboard: ['الرئيسية', 'سەرەکی', 'سەرەکی', 'Overview'],
  navIncomes: ['الواردات', 'داهاتەکان', 'داهات', 'Income'],
  navExpenses: ['المصاريف', 'خەرجییەکان', 'خەرجی', 'Expenses'],
  navCategories: ['الفئات', 'پۆلەکان', 'جۆر', 'Categories'],
  navPeople: ['الأشخاص', 'کەسەکان', 'کەس', 'People'],
  navReports: ['التقارير', 'ڕاپۆرتەکان', 'ڕاپۆرت', 'Reports'],
  navSettings: ['الإعدادات', 'ڕێکخستنەکان', 'ڕێکخستن', 'Settings'],
  navAbout: ['حول البرنامج', 'دەربارەی بەرنامە', 'دەربارەی پرۆگرامی', 'About'],

  // period
  pDay: ['يوم', 'ڕۆژ', 'ڕۆژ', 'Day'],
  pMonth: ['شهر', 'مانگ', 'هەیڤ', 'Month'],
  pYear: ['سنة', 'ساڵ', 'سال', 'Year'],
  pAll: ['منذ البداية', 'لە سەرەتاوە', 'ژ دەستپێکێ', 'All time'],
  pCustom: ['فترة مخصصة', 'ماوەی دیاریکراو', 'ماوەیێ دەستنیشانکری', 'Custom range'],
  from: ['من', 'لە', 'ژ', 'From'],
  to: ['إلى', 'بۆ', 'هەتا', 'To'],
  today: ['اليوم', 'ئەمڕۆ', 'ئەڤرۆ', 'Today'],
  prev: ['السابق', 'پێشوو', 'یێ بەری', 'Previous'],
  next: ['التالي', 'دواتر', 'یێ پاشی', 'Next'],

  // totals
  totalIncome: ['إجمالي الواردات', 'کۆی داهات', 'سەرجەمێ داهاتی', 'Total income'],
  catExpenses: ['مصاريف الواردات', 'خەرجیی داهاتەکان', 'خەرجیێن داهاتان', 'Income-related expenses'],
  privExpenses: ['المصاريف الخاصة', 'خەرجیی تایبەت', 'خەرجیێن تایبەت', 'Private expenses'],
  totalExpenses: ['إجمالي المصاريف', 'کۆی خەرجی', 'سەرجەمێ خەرجیان', 'Total expenses'],
  net: ['الصافي', 'قازانجی پوخت', 'قازانجا پاقژ', 'Net'],
  netProfit: ['صافي الربح', 'قازانجی پوخت', 'قازانجا پاقژ', 'Net profit'],
  income: ['وارد', 'داهات', 'داهات', 'Income'],
  expense: ['مصروف', 'خەرجی', 'خەرجی', 'Expense'],
  incomes: ['الواردات', 'داهاتەکان', 'داهات', 'Income'],
  expenses: ['المصاريف', 'خەرجییەکان', 'خەرجی', 'Expenses'],
  total: ['المجموع', 'کۆ', 'سەرجەم', 'Total'],
  count: ['العدد', 'ژمارە', 'هژمار', 'Count'],
  share: ['النسبة', 'ڕێژە', 'ڕێژە', 'Share'],

  // fields
  amount: ['المبلغ', 'بڕی پارە', 'بڕێ پارەی', 'Amount'],
  details: ['التفاصيل', 'وردەکاری', 'هویرکاری', 'Details'],
  date: ['التاريخ', 'بەروار', 'ڕێکەفت', 'Date'],
  category: ['الفئة', 'پۆل', 'جۆر', 'Category'],
  by: ['من قبل', 'لەلایەن', 'ژ لایێ', 'By'],
  type: ['النوع', 'جۆر', 'جۆرێ خەرجیێ', 'Type'],
  name: ['الاسم', 'ناو', 'ناڤ', 'Name'],
  color: ['اللون', 'ڕەنگ', 'ڕەنگ', 'Color'],
  all: ['الكل', 'هەموو', 'هەمی', 'All'],
  allCategories: ['كل الفئات', 'هەموو پۆلەکان', 'هەمی جۆر', 'All categories'],
  allPeople: ['كل الأشخاص', 'هەموو کەسەکان', 'هەمی کەس', 'All people'],
  allTypes: ['كل الأنواع', 'هەموو جۆرەکان', 'هەمی جۆر', 'All types'],
  none: ['بدون', 'هیچ', 'چ نە', 'None'],
  unspecified: ['غير محدد', 'دیارینەکراو', 'نە دیارکری', 'Not set'],
  newCategory: ['+ فئة جديدة', '+ پۆلی نوێ', '+ جۆرەکێ نوی', '+ New category'],
  newPerson: ['+ اسم جديد', '+ ناوی نوێ', '+ ناڤەکێ نوی', '+ New name'],
  newCategoryName: ['اسم الفئة الجديدة', 'ناوی پۆلی نوێ', 'ناڤێ جۆرێ نوی', 'New category name'],
  newPersonName: ['الاسم الجديد', 'ناوی نوێ', 'ناڤێ نوی', 'New name'],
  kindCategory: ['تابع لفئة وارد', 'سەر بە پۆلی داهات', 'گرێدای جۆرەکێ داهاتی', 'Belongs to an income category'],
  kindPrivate: ['مصروف خاص', 'خەرجیی تایبەت', 'خەرجیا تایبەت', 'Private expense'],
  kindCategoryShort: ['تابع لفئة', 'سەر بە پۆل', 'گرێدای جۆری', 'Category'],
  kindPrivateShort: ['خاص', 'تایبەت', 'تایبەت', 'Private'],
  linkedIncome: ['مرتبط بوارد محدد (اختياري)', 'بەستراو بە داهاتێکی دیاریکراو (ئارەزوومەندانە)', 'گرێدای داهاتەکێ دیارکری (ب کەیفا تە)', 'Linked to a specific income (optional)'],
  linkedTo: ['مرتبط بـ', 'بەستراوە بە', 'گرێدایە ب', 'Linked to'],
  notLinked: ['غير مرتبط بوارد محدد', 'بە داهاتێکی دیاریکراو نەبەستراوە', 'ب چ داهاتان ڤە نەگرێدایە', 'Not linked to a specific income'],
  itsExpenses: ['مصاريفه', 'خەرجییەکانی', 'خەرجیێن وی', 'Its expenses'],
  optional: ['اختياري', 'ئارەزوومەندانە', 'ب کەیفا تە', 'optional'],
  detailsHint: ['مثال: وصف العملية، أو مبلغ بالدولار إن وُجد', 'نموونە: وەسفی کارەکە، یان بڕی دۆلار ئەگەر هەبوو', 'نموونە: وەسفا کاری، یان بڕێ دۆلاری ئەگەر هەبیت', 'e.g. what it was for, or a US dollar amount if any'],

  // actions
  add: ['إضافة', 'زیادکردن', 'زێدەکرن', 'Add'],
  addIncome: ['إضافة وارد', 'زیادکردنی داهات', 'زێدەکرنا داهاتی', 'Add income'],
  addExpense: ['إضافة مصروف', 'زیادکردنی خەرجی', 'زێدەکرنا خەرجیێ', 'Add expense'],
  addCategory: ['إضافة فئة', 'زیادکردنی پۆل', 'زێدەکرنا جۆری', 'Add category'],
  addPerson: ['إضافة شخص', 'زیادکردنی کەس', 'زێدەکرنا کەسی', 'Add person'],
  addExpenseFor: ['إضافة مصروف لهذا الوارد', 'زیادکردنی خەرجی بۆ ئەم داهاتە', 'زێدەکرنا خەرجیێ بۆ ڤی داهاتی', 'Add an expense for this income'],
  editIncome: ['تعديل الوارد', 'دەستکاریی داهات', 'دەستکاریا داهاتی', 'Edit income'],
  editExpense: ['تعديل المصروف', 'دەستکاریی خەرجی', 'دەستکاریا خەرجیێ', 'Edit expense'],
  editCategory: ['تعديل الفئة', 'دەستکاریی پۆل', 'دەستکاریا جۆری', 'Edit category'],
  editPerson: ['تعديل الاسم', 'دەستکاریی ناو', 'دەستکاریا ناڤی', 'Edit name'],
  edit: ['تعديل', 'دەستکاری', 'دەستکاری', 'Edit'],
  del: ['حذف', 'سڕینەوە', 'ژێبرن', 'Delete'],
  save: ['حفظ', 'پاشەکەوتکردن', 'پاشەکەفتکرن', 'Save'],
  cancel: ['إلغاء', 'هەڵوەشاندنەوە', 'هەلوەشاندن', 'Cancel'],
  close: ['إغلاق', 'داخستن', 'گرتن', 'Close'],
  search: ['بحث في التفاصيل…', 'گەڕان لە وردەکاری…', 'لێگەڕیان د هویرکاریان دا…', 'Search details…'],
  savePdf: ['حفظ PDF', 'پاشەکەوتکردنی PDF', 'پاشەکەفتکرنا PDF', 'Save PDF'],
  print: ['طباعة', 'چاپکردن', 'چاپکرن', 'Print'],
  viewAll: ['عرض الكل', 'پیشاندانی هەموو', 'نیشاندانا هەمیان', 'View all'],

  // dashboard
  balanceTitle: ['ميزان الفترة', 'تەرازووی ماوەکە', 'تەرازیا ماوەی', 'Balance for the period'],
  overTime: ['الواردات والمصاريف عبر الوقت', 'داهات و خەرجی بە پێی کات', 'داهات و خەرجی ل دویڤ دەمی', 'Income and expenses over time'],
  byCategory: ['حسب الفئة', 'بە پێی پۆل', 'ل دویڤ جۆری', 'By category'],
  byPerson: ['حسب الشخص', 'بە پێی کەس', 'ل دویڤ کەسی', 'By person'],
  recent: ['آخر العمليات', 'دوایین کارەکان', 'دوماهیک کار', 'Latest entries'],
  noData: ['لا توجد عمليات في هذه الفترة', 'لەم ماوەیەدا هیچ کارێک نییە', 'د ڤی ماوەی دا چ کار نینن', 'No entries in this period'],
  privateRow: ['مصاريف خاصة', 'خەرجیی تایبەت', 'خەرجیێن تایبەت', 'Private expenses'],
  broughtIncome: ['واردات سجّلها', 'داهاتی تۆمارکراو', 'داهاتێن تۆمارکرین', 'Income recorded'],
  paidExpenses: ['مصاريف سجّلها', 'خەرجیی تۆمارکراو', 'خەرجیێن تۆمارکرین', 'Expenses recorded'],

  // empty states
  emptyIncomes: ['لا توجد واردات هنا بعد. سجّل أول وارد بزر "إضافة وارد".', 'هێشتا هیچ داهاتێک نییە. یەکەم داهات بە دوگمەی "زیادکردنی داهات" تۆمار بکە.', 'هێشتا چ داهات نینن. داهاتێ ئێکێ ب دوگمەیا "زێدەکرنا داهاتی" تۆمار بکە.', 'No income here yet. Record the first one with “Add income”.'],
  emptyExpenses: ['لا توجد مصاريف هنا بعد. سجّل أول مصروف بزر "إضافة مصروف".', 'هێشتا هیچ خەرجییەک نییە. یەکەم خەرجی بە دوگمەی "زیادکردنی خەرجی" تۆمار بکە.', 'هێشتا چ خەرجی نینن. خەرجیا ئێکێ ب دوگمەیا "زێدەکرنا خەرجیێ" تۆمار بکە.', 'No expenses here yet. Record the first one with “Add expense”.'],
  emptyCategories: ['أضف أنواع وارداتك هنا، ثم سجّل الواردات والمصاريف عليها.', 'جۆرەکانی داهاتەکەت لێرە زیاد بکە، پاشان داهات و خەرجییان لەسەر تۆمار بکە.', 'جۆرێن داهاتێ خۆ ل ڤێرە زێدە بکە، پاشی داهات و خەرجیان ل سەر تۆمار بکە.', 'Add your kinds of income here, then record income and expenses against them.'],
  emptyPeople: ['أضف أسماء من يسجّلون الواردات والمصاريف.', 'ناوی ئەو کەسانە زیاد بکە کە داهات و خەرجی تۆمار دەکەن.', 'ناڤێن وان کەسان زێدە بکە یێن داهات و خەرجیان تۆمار دکەن.', 'Add the names of the people who record income and expenses.'],

  // confirm / validation / toasts
  confirmDelete: ['هل تريد حذف هذا السجل؟ لا يمكن التراجع عن الحذف.', 'دەتەوێت ئەم تۆمارە بسڕیتەوە؟ ناگەڕێتەوە.', 'تە دڤێت ڤی تۆماری ژێ ببەی؟ نازڤڕیتەڤە.', 'Delete this entry? This cannot be undone.'],
  confirmDeleteIncome: ['هل تريد حذف هذا الوارد؟ المصاريف المرتبطة به ستبقى على فئته.', 'دەتەوێت ئەم داهاتە بسڕیتەوە؟ خەرجییە بەستراوەکانی لەسەر پۆلەکەی دەمێننەوە.', 'تە دڤێت ڤی داهاتی ژێ ببەی؟ خەرجیێن گرێدای دێ ل سەر جۆرێ وی مینن.', 'Delete this income? Expenses linked to it stay under its category.'],
  inUse: ['لا يمكن الحذف لأنه مستخدم في عمليات مسجّلة. يمكنك تعديل الاسم.', 'ناسڕدرێتەوە چونکە لە تۆمارەکاندا بەکارهاتووە. دەتوانیت ناوەکەی بگۆڕیت.', 'ناهێتە ژێبرن چونکی د تۆماران دا هاتیە بکارئینان. تو دشێی ناڤی بگوهۆڕی.', 'It cannot be deleted because entries use it. You can rename it instead.'],
  errAmount: ['اكتب مبلغًا أكبر من صفر', 'بڕێک لە سفر زیاتر بنووسە', 'بڕەکێ ژ سفرێ مەزنتر بنڤیسە', 'Enter an amount greater than zero'],
  errCategory: ['اختر فئة', 'پۆلێک هەڵبژێرە', 'جۆرەکی هەلبژێرە', 'Choose a category'],
  errName: ['اكتب الاسم', 'ناوەکە بنووسە', 'ناڤی بنڤیسە', 'Enter a name'],
  errDate: ['اختر التاريخ', 'بەروار هەڵبژێرە', 'ڕێکەفتێ هەلبژێرە', 'Choose a date'],
  errExists: ['هذا الاسم موجود مسبقًا', 'ئەم ناوە پێشتر هەیە', 'ئەڤ ناڤە بەری نوکە هەیە', 'This name already exists'],
  saved: ['تم الحفظ', 'پاشەکەوت کرا', 'هاتە پاشەکەفتکرن', 'Saved'],
  deleted: ['تم الحذف', 'سڕایەوە', 'هاتە ژێبرن', 'Deleted'],
  yesDelete: ['نعم، احذف', 'بەڵێ، بیسڕەوە', 'بەلێ، ژێ ببە', 'Yes, delete'],

  // reports
  reportTitle: ['تقرير الواردات والمصاريف', 'ڕاپۆرتی داهات و خەرجی', 'ڕاپۆرتا داهات و خەرجیان', 'Income and expenses report'],
  reportOptions: ['محتوى التقرير', 'ناوەڕۆکی ڕاپۆرت', 'ناڤەڕۆکا ڕاپۆرتێ', 'Report contents'],
  period: ['الفترة', 'ماوە', 'ماوە', 'Period'],
  secSummary: ['الملخص', 'پوختە', 'پوختە', 'Summary'],
  secByCategory: ['جدول الفئات', 'خشتەی پۆلەکان', 'خشتەیا جۆران', 'Category table'],
  secByPerson: ['جدول الأشخاص', 'خشتەی کەسەکان', 'خشتەیا کەسان', 'People table'],
  secIncomes: ['تفاصيل الواردات', 'وردەکاریی داهاتەکان', 'هویرکاریێن داهاتان', 'Income details'],
  secExpenses: ['تفاصيل المصاريف', 'وردەکاریی خەرجییەکان', 'هویرکاریێن خەرجیان', 'Expense details'],
  issuedOn: ['تاريخ الإصدار', 'بەرواری دەرچوون', 'ڕێکەفتا دەرکەفتنێ', 'Issued on'],
  filterLabel: ['التصفية', 'پاڵاوتن', 'پالاوتن', 'Filter'],
  pdfSaved: ['تم حفظ ملف PDF', 'فایلی PDF پاشەکەوت کرا', 'فایلێ PDF هاتە پاشەکەفتکرن', 'PDF saved'],
  openFile: ['فتح الملف', 'کردنەوەی فایل', 'ڤەکرنا فایلی', 'Open file'],
  preparing: ['جارٍ التجهيز…', 'ئامادە دەکرێت…', 'دهێتە ئامادەکرن…', 'Preparing…'],
  developedBy: ['تم تطوير هذا البرنامج من قبل', 'ئەم بەرنامەیە دروستکراوە لەلایەن', 'ئەڤ پرۆگرامە هاتیە چێکرن ژ لایێ', 'This program was developed by'],

  // settings
  language: ['اللغة', 'زمان', 'زمان', 'Language'],
  security: ['الحماية', 'پاراستن', 'پاراستن', 'Security'],
  pwOff: ['البرنامج يفتح بدون كلمة مرور.', 'بەرنامەکە بێ وشەی نهێنی دەکرێتەوە.', 'پرۆگرام بێ پەیڤا نهێنی ڤەدبیت.', 'The program opens without a password.'],
  pwOn: ['البرنامج محمي بكلمة مرور عند الفتح.', 'بەرنامەکە لە کاتی کردنەوەدا بە وشەی نهێنی پارێزراوە.', 'پرۆگرام دەمێ ڤەکرنێ ب پەیڤا نهێنی پاراستیە.', 'The program asks for a password when it opens.'],
  pwSet: ['تعيين كلمة مرور', 'دانانی وشەی نهێنی', 'دانانا پەیڤا نهێنی', 'Set a password'],
  pwChange: ['تغيير كلمة المرور', 'گۆڕینی وشەی نهێنی', 'گوهۆڕینا پەیڤا نهێنی', 'Change password'],
  pwRemove: ['إزالة كلمة المرور', 'لابردنی وشەی نهێنی', 'ڕاکرنا پەیڤا نهێنی', 'Remove password'],
  pwCurrent: ['كلمة المرور الحالية', 'وشەی نهێنیی ئێستا', 'پەیڤا نهێنی یا نوکە', 'Current password'],
  pwNew: ['كلمة المرور الجديدة', 'وشەی نهێنیی نوێ', 'پەیڤا نهێنی یا نوی', 'New password'],
  pwConfirm: ['تأكيد كلمة المرور', 'دووپاتکردنەوەی وشەی نهێنی', 'پشتڕاستکرنا پەیڤا نهێنی', 'Confirm password'],
  pwMismatch: ['كلمتا المرور غير متطابقتين', 'دوو وشە نهێنییەکە وەک یەک نین', 'هەردوو پەیڤێن نهێنی وەک ئێک نینن', 'The two passwords do not match'],
  pwShort: ['كلمة المرور قصيرة: 4 أحرف على الأقل', 'وشەی نهێنی کورتە: لانیکەم 4 پیت', 'پەیڤا نهێنی کورتە: کێمترین 4 پیت', 'Too short: at least 4 characters'],
  pwWrong: ['كلمة المرور غير صحيحة', 'وشەی نهێنی هەڵەیە', 'پەیڤا نهێنی خەلەتە', 'Wrong password'],
  pwForgetNote: ['احفظها جيدًا: لا توجد طريقة لاستعادتها إن نسيتها.', 'باش لەبیری بکە: ئەگەر لەبیرت چوو ڕێگایەک بۆ گەڕاندنەوەی نییە.', 'باش ل بیرا خۆ بهێلە: ئەگەر تە ژ بیر کر چ ڕێک بۆ زڤڕاندنێ نینن.', 'Keep it safe: there is no way to recover it if you forget it.'],
  enterPassword: ['اكتب كلمة المرور لفتح البرنامج', 'وشەی نهێنی بنووسە بۆ کردنەوەی بەرنامە', 'پەیڤا نهێنی بنڤیسە بۆ ڤەکرنا پرۆگرامی', 'Enter your password to open the program'],
  unlock: ['فتح', 'کردنەوە', 'ڤەکرن', 'Unlock'],
  backup: ['النسخ الاحتياطي', 'پاشەکەوتی یەدەگ', 'کۆپیا یەدەگ', 'Backup'],
  backupNote: ['بياناتك محفوظة على هذا الحاسوب فقط. احفظ نسخة احتياطية بين فترة وأخرى في مكان آمن.', 'داتاکانت تەنها لەسەر ئەم کۆمپیوتەرە پاشەکەوت کراون. جار جار کۆپییەکی یەدەگ لە شوێنێکی پارێزراو هەڵبگرە.', 'داتایێن تە ب تنێ ل سەر ڤی کۆمپیوتەری دپاراستینە. جار جار کۆپیەکا یەدەگ ل جهەکێ پاراستی هەلبگرە.', 'Your data is stored on this computer only. Save a backup copy somewhere safe from time to time.'],
  backupExport: ['حفظ نسخة احتياطية', 'هەڵگرتنی کۆپیی یەدەگ', 'هەلگرتنا کۆپیا یەدەگ', 'Save a backup'],
  backupImport: ['استعادة من نسخة', 'گەڕاندنەوە لە کۆپی', 'زڤڕاندن ژ کۆپیێ', 'Restore from a backup'],
  backupDone: ['تم حفظ النسخة الاحتياطية', 'کۆپیی یەدەگ هەڵگیرا', 'کۆپیا یەدەگ هاتە هەلگرتن', 'Backup saved'],
  restoreConfirm: ['الاستعادة ستستبدل كل البيانات الحالية ببيانات النسخة. هل تريد المتابعة؟', 'گەڕاندنەوە هەموو داتاکانی ئێستا بە داتای کۆپییەکە دەگۆڕێت. بەردەوام دەبیت؟', 'زڤڕاندن دێ هەمی داتایێن نوکە ب داتایێن کۆپیێ گوهۆڕیت. تو بەردەوام دبی؟', 'Restoring replaces all current data with the backup. Continue?'],
  yesRestore: ['نعم، استعد', 'بەڵێ، بیگەڕێنەوە', 'بەلێ، بزڤڕینە', 'Yes, restore'],
  restored: ['تمت الاستعادة', 'گەڕێندرایەوە', 'هاتە زڤڕاندن', 'Restored'],
  badFile: ['هذا الملف ليس نسخة احتياطية صالحة من ميزان', 'ئەم فایلە کۆپییەکی یەدەگی دروستی میزان نییە', 'ئەڤ فایلە کۆپیەکا دروست یا میزانێ نینە', 'This file is not a valid Mizan backup'],
  startup: ['شاشة البداية', 'شاشەی دەستپێک', 'شاشەیا دەستپێکێ', 'Start screen'],
  splashToggle: ['عرض شاشة البداية المتحركة عند فتح البرنامج', 'پیشاندانی شاشەی جووڵاوی دەستپێک لە کاتی کردنەوەی بەرنامە', 'نیشاندانا شاشەیا لڤوک یا دەستپێکێ دەمێ ڤەکرنا پرۆگرامی', 'Show the animated start screen when the program opens'],
  updates: ['التحديثات', 'نوێکردنەوەکان', 'نویکرن', 'Updates'],
  version: ['الإصدار', 'وەشان', 'ڤەرژن', 'Version'],
  checkUpdates: ['البحث عن تحديثات', 'گەڕان بەدوای نوێکردنەوە', 'لێگەڕیان ل نویکرنان', 'Check for updates'],
  checking: ['جارٍ البحث عن تحديثات…', 'گەڕان بەدوای نوێکردنەوە…', 'لێگەڕیان ل نویکرنان…', 'Checking for updates…'],
  upToDate: ['أنت تستخدم أحدث إصدار', 'نوێترین وەشان بەکاردەهێنیت', 'تو نویترین ڤەرژنێ بکاردئینی', 'You have the latest version'],
  updAvailable: ['يتوفر إصدار جديد {v}، ويُفضَّل التحديث', 'وەشانێکی نوێ {v} بەردەستە، باشترە نوێی بکەیتەوە', 'ڤەرژنەکا نوی {v} بەردەستە، باشترە نوی بکەی', 'Version {v} is available. Updating is recommended'],
  updNow: ['تحديث الآن', 'ئێستا نوێی بکەوە', 'نوکە نوی بکە', 'Update now'],
  updLater: ['لاحقًا', 'دواتر', 'پاشی', 'Later'],
  updDownloading: ['جارٍ تنزيل التحديث… {p}%', 'نوێکردنەوە دادەبەزێت… {p}%', 'نویکرن دهێتە داگرتن… {p}%', 'Downloading the update… {p}%'],
  updReady: ['التحديث جاهز. سيُعاد تشغيل البرنامج لتثبيته.', 'نوێکردنەوە ئامادەیە. بەرنامەکە دووبارە دەکرێتەوە بۆ دامەزراندنی.', 'نویکرن ئامادەیە. پرۆگرام دێ دووبارە ڤەبیت بۆ دامەزراندنێ.', 'The update is ready. The program will restart to install it.'],
  updRestart: ['إعادة التشغيل والتثبيت', 'دووبارە کردنەوە و دامەزراندن', 'دووبارە ڤەکرن و دامەزراندن', 'Restart and install'],
  updOff: ['التحديث التلقائي غير مفعّل في هذه النسخة.', 'نوێکردنەوەی خۆکار لەم وەشانەدا چالاک نییە.', 'نویکرنا خۆکار د ڤێ ڤەرژنێ دا چالاک نینە.', 'Automatic updates are not enabled in this build.'],
  updError: ['تعذّر التحقق من التحديثات. تأكد من اتصال الإنترنت.', 'نەتوانرا پشکنین بۆ نوێکردنەوە بکرێت. دڵنیابە لە هێڵی ئینتەرنێت.', 'پشکنینا نویکرنان نەهاتە کرن. پشتڕاست بە ژ هێلا ئینتەرنێتێ.', 'Could not check for updates. Check your internet connection.'],

  // about
  aboutText: ['برنامج لتسجيل الواردات والمصاريف حسب الفئات، ومعرفة صافي الربح لكل فئة، وطباعة تقارير أنيقة.', 'بەرنامەیەک بۆ تۆمارکردنی داهات و خەرجی بە پێی پۆل، زانینی قازانجی پوختی هەر پۆلێک، و چاپکردنی ڕاپۆرتی جوان.', 'پرۆگرامەک بۆ تۆمارکرنا داهات و خەرجیان ل دویڤ جۆران، زانینا قازانجا پاقژ یا هەر جۆرەکی، و چاپکرنا ڕاپۆرتێن جوان.', 'A program for recording income and expenses by category, seeing the net profit of each category, and printing clean reports.'],
  visitSite: ['زيارة الموقع', 'سەردانی ماڵپەڕ', 'سەرەدانا مالپەڕی', 'Visit the website'],
  rights: ['جميع الحقوق محفوظة', 'هەموو مافەکان پارێزراون', 'هەمی ماف پاراستینە', 'All rights reserved'],
};

const MONTHS = {
  ar: ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'],
  ckb: ['کانوونی دووەم', 'شوبات', 'ئازار', 'نیسان', 'ئایار', 'حوزەیران', 'تەممووز', 'ئاب', 'ئەیلوول', 'تشرینی یەکەم', 'تشرینی دووەم', 'کانوونی یەکەم'],
  kmr: ['کانوینا دووێ', 'شوبات', 'ئادار', 'نیسان', 'ئایار', 'حزیران', 'تیرمەهـ', 'تەباخ', 'ئیلون', 'چریا ئێکێ', 'چریا دووێ', 'کانوینا ئێکێ'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

let cur = 'ar';
const IDX = { ar: 0, ckb: 1, kmr: 2, en: 3 };

export function setLang(code) {
  cur = IDX[code] !== undefined ? code : 'ar';
  const l = LANGS.find((x) => x.code === cur);
  document.documentElement.lang = cur === 'kmr' ? 'ku' : cur;
  document.documentElement.dir = l.dir;
}
export function lang() { return cur; }
export function dir() { return LANGS.find((x) => x.code === cur).dir; }
export function t(key, vars) {
  const row = T[key];
  let s = row ? row[IDX[cur]] : key;
  if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
  return s;
}
export function monthName(m) { return MONTHS[cur][m - 1]; }
export const ALL_KEYS = Object.keys(T);
export const _T = T;
