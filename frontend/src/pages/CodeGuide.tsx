import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Boxes,
  Check,
  Code2,
  Database,
  KeyRound,
  Layout,
  MessageSquareQuote,
  Sparkles,
  TriangleAlert,
} from 'lucide-react'

/**
 * The Arabic walkthrough of the code, for explaining LIFE OS in an interview.
 *
 * This page is Arabic-only on purpose: it is the script he speaks, and the
 * words have to be his, not a translation of a translation. The layout still
 * follows the site's rules - logical properties, Cairo, light and dark - so it
 * sits in the same product as the rest of the app.
 */

interface QA {
  q: string
  a: string
}

interface Layer {
  id: string
  num: string
  title: string
  oneLiner: string
  what: string
  why: string[]
  files: string[]
  qa: QA[]
  trap: string
  icon: typeof Database
  status?: string
}

const LAYERS: Layer[] = [
  {
    id: 'data',
    num: '٠١',
    title: 'طبقة البيانات',
    oneLiner: 'حداشر جدول، وكل صف شخصي معاه صاحبه.',
    icon: Database,
    what:
      'الداتابيز فيها ١١ جدول: المستخدمين، المهام، الفلوس، الميزانيات، العادات، تسجيل العادات اليومي، الأهداف، معالم الأهداف، محادثات المساعد، رسائل المساعد، والمواعيد. كل جدول فيه بياناته مكتوبة مرة واحدة في SQLAlchemy، والشكل النهائي بيتعمل بميجريشن من Alembic.',
    why: [
      'كل صف شخصي فيه user_id مربوط بجدول المستخدمين، وعليه ON DELETE CASCADE. يعني لما حد يمسح حسابه، كل حاجة ليه بتروح معاه من غير سطر كود زيادة.',
      'الفلوس متخزنة NUMERIC(12,2) مش float. الفلوت بيخلي 0.1 + 0.2 ميطلعوش 0.3، وميزانية بتتحسب بالفلوت هتفرق معاك في القرش.',
      'كل الأوقات متخزنة timezone-aware، فاليوم بيتحدد بتوقيت المستخدم نفسه (Africa/Cairo مثلاً)، مش بتوقيت السيرفر.',
      'جدول تسجيل العادات عليه قيد unique على (habit_id, log_date)، فتسجيل نفس اليوم مرتين بيعدّل مش بيكرر.',
      'المواعيد (events) جدول لوحده ومش نوع من المهام. المهمة بتخلص، أما الميعاد بيحصل في وقته سواء استعديت له أو لأ. والمهمة تقدر تتوصل بميعاد عشان التحضير والحدث يبقوا في نفس البلوك.',
      'الشكل ملك Alembic مش create_all. create_all بتعدي أي تغيير في الموديل من غير ما تقول، فعمود جديد على داتابيز شغالة عمره ما هيظهر. والميجريشن بتفشل في التست بدل ما تفشل عند الناس.',
    ],
    files: [
      'backend/app/models/__init__.py',
      'backend/migrations/versions/',
      'backend/app/database/migrations.py',
    ],
    qa: [
      {
        q: 'ليه ١١ جدول مش جدول واحد كبير؟',
        a: 'لأن كل نوع بيانات له شكله وقواعده. المهمة ليها أولوية وحالة، والميعاد ليه بداية ونهاية. لو حطيتهم في جدول واحد هتحتاج أعمدة فاضية كتير وقواعد مش هتقدر تفرضها. والجداول المنفصلة خلت الحذف والتعامل مع كل جزء واضح.',
      },
      {
        q: 'إزاي تضمن إن حذف الحساب بيمسح كل حاجة؟',
        a: 'الحذف بيحصل على صف المستخدم، وكل جدول مربوط بيه بـON DELETE CASCADE، فالداتابيز نفسها بتمسح الباقي. وفيه تست بيعمل حساب، بيحطله بيانات، بيمسحه، وبيتأكد إن كل حاجة راحت.',
      },
      {
        q: 'ليه عملت ميجريشن في مشروع لوحدك؟',
        a: 'لأني اتحرقت قبل كده: عدّلت الموديل ونسيت الداتابيز، فالشغل شغال عندي وواقع عند غيري. الميجريشن بتخلي الشكل نسخة موثقة في الريبو، وبتفشل في التست لو نسيت تعملها.',
      },
    ],
    trap:
      'لو حد سألك عن الترقيم: الجداول بتستخدم UUID مش رقم متزايد، عشان الـid ميبقاش بيقولك عندي كام مستخدم ولا يخليك تخمن id تاني.',
  },
  {
    id: 'api',
    num: '٠٢',
    title: 'الـAPI',
    oneLiner: 'FastAPI، كل فيتشر ملف، والـschema هو العقد.',
    icon: Boxes,
    what:
      'السيرفر FastAPI. كل فيتشر له ملف راوتر خاص: auth، users، tasks، events، finance، habits، goals، analytics، ai، demo، admin. المدخلات والمخرجات كلها مكتوبة كـPydantic schemas، والـAPI بتوثيق تلقائي على /api/docs.',
    why: [
      'الـschemas منفصلة عن جداول الداتابيز. ده اللي بيمنع العميل إنه يبعت user_id أو password_hash أو created_at ويكتبهم بنفسه: اللي مش في الـschema بيتشال وخلاص.',
      'كل صف بيتجيب من الداتابيز بيمر على دالة واحدة بتتأكد إنه بتاع صاحب الجلسة، وإلا بترجع 404 مش 403. الفرق إن 404 مش بتقول لحد إن الصف موجود أصلاً عند حد تاني.',
      'كل استعلام فيه شرط على user_id، وفيه فهارس على (user_id, due_at) و(user_id, transaction_date) عشان الترتيب والفلترة ميعملوش مسح للجدول كله.',
      'نفس السيرفر بيقدّم الـAPI والواجهة المبنية. يعني URL واحد، مفيش CORS في البرودكشن، والكوكي same-origin فتقدر تكون httpOnly.',
      'الأخطاء كلها بنفس الشكل، والواجهة عندها مكان واحد تفهم منه الخطأ ورسالته.',
    ],
    files: ['backend/app/api/', 'backend/app/schemas/__init__.py', 'backend/app/api/deps.py', 'backend/app/main.py'],
    qa: [
      {
        q: 'إيه الفرق بين model وschema؟',
        a: 'الموديل هو شكل الجدول في الداتابيز. الـschema هو شكل الطلب والرد على الشبكة. الفصل بينهم أمان: حتى لو حد عرف اسم عمود سري، مش هيقدر يبعته لأن الـschema مش بتقبله.',
      },
      {
        q: 'ليه 404 وانت عارف إن الصف موجود بس مش بتاعه؟',
        a: 'عشان ما أقولش لحد إن الصف ده موجود. لو رجعت 403 يبقى أنا بأكد وجوده، وده معلومة عن مستخدم تاني.',
      },
      {
        q: 'لو نسيت شرط user_id في استعلام واحد؟',
        a: 'ده أخطر باج ممكن في تطبيق زي ده، وعشان كده فيه تست مخصص له: حسابين، التاني بيحاول يقرأ ويعدّل ويمسح صفوف الأول، وبيطلع بقائمة فاضية و404. التست دي أهم تست في المشروع عندي.',
      },
    ],
    trap:
      'خد بالك: الحماية مش في الواجهة. الواجهة بتخفي الزرار، والسيرفر هو اللي بيرفض. لو حد نادى الـAPI بالإيد، الرفض بيحصل في السيرفر.',
  },
  {
    id: 'auth',
    num: '٠٣',
    title: 'المصادقة',
    oneLiner: 'باسورد متشفّر، وجلسة في كوكي مش بيقراها الجافاسكريبت.',
    icon: KeyRound,
    what:
      'التسجيل بيشفّر الباسورد بـbcrypt وبيصدر JWT فيه رقم المستخدم، وبيحطه في كوكي httpOnly. كل طلب بيقرأ الكوكي دي، يفك التوكن، يجيب المستخدم، ولو مفيش، بيرجع 401.',
    why: [
      'الكوكي httpOnly معناها إن جافاسكريبت الصفحة نفسها مش قادرة تقراها. فلو حصل XSS، اللي بياخد التوكن من localStorage مش هيلاقي حاجة.',
      'الكوكي SameSite=Lax، فموقع تاني مش هيقدر يبعت فورم بالجلسة بتاعتك. وSecure في البرودكشن عشان ما تخرجش على HTTP.',
      'رسالة واحدة للايميل الغلط والباسورد الغلط: "الإيميل أو الباسورد غلط". لو الرسالتين مختلفين، أي حد يقدر يعرف مين عنده حساب.',
      'محاولات الدخول محدودة لكل إيميل في نافذة خمس دقايق، عشان التخمين يبقى مكلف.',
      'حذف الحساب بيطلب الباسورد تاني، عشان جلسة مسروقة ما تقدرش تمسح حسابك.',
      'السيرفر بيرفض يشتغل في البرودكشن لو المفتاح اللي بيوقّع التوكنات لسه قيمته الافتراضية.',
    ],
    files: ['backend/app/api/auth.py', 'backend/app/api/deps.py', 'backend/app/services/security.py', 'backend/app/config.py'],
    qa: [
      {
        q: 'ليه الكوكي مش توكن في localStorage؟',
        a: 'لأن localStorage أي سطر جافاسكريبت في الصفحة يقدر يقراه. الكوكي httpOnly الجافاسكريبت مش شايفاها، والمتصفح هو اللي بيبعتها لوحده. وخليها same-origin مع الـAPI عشان المتصفح يبعتها مع كل طلب من غير كود.',
      },
      {
        q: 'إزاي بتمنع حد يعرف إن الإيميل متسجل؟',
        a: 'في الدخول، رسالة واحدة للحالتين. وفي التسجيل، الرد بيقول الإيميل مستخدم، وده مقصود لأن التسجيل لازم يقولك تكمل ولا لأ.',
      },
      {
        q: 'إيه أضعف حاجة في تصميم الجلسة ده؟',
        a: 'الجلسة سبع أيام ومفيش قائمة إلغاء. لو التوكن اتسرق، بيفضل شغال لحد ما ينتهي. الحل اللي كنت هعمله: جلسات متخزنة في الداتابيز أو refresh قصير، عشان تقدر تلغي جلسة واحدة.',
      },
      {
        q: 'ليه bcrypt وانت بتقطع الباسورد على ٧٢ بايت؟',
        a: 'bcrypt نفسه بيبص على أول ٧٢ بايت بس، فأنا بقطع بنفسي بدل ما المكتبة ترمي خطأ على باسورد طويل. والتكلفة ١٢ عشان تكون بطيئة مع المهاجم وسريعة معاك.',
      },
    ],
    trap:
      'متحاولش تقول إن النظام "مستحيل يتخترق". قول إنه بيقلل المخاطر، وإنك عارف الحدود: مفيش إلغاء جلسة، والـrate limit في الذاكرة فبيشتغل على نسخة واحدة.',
  },
  {
    id: 'frontend',
    num: '٠٤',
    title: 'الواجهة',
    oneLiner: 'React وTypeScript، صفحة لكل شاشة، والعربي لغة أولى.',
    icon: Layout,
    what:
      'الواجهة React 19 مع TypeScript وVite وTailwind. كل شاشة في ملف: الرئيسية، المخطط، الفلوس، العادات، الأهداف، التحليلات، المساعد، الإعدادات. الحالة المشتركة (المستخدم واللغة والثيم) في مكان واحد، والباقي كل صفحة بتجيبه بنفسها.',
    why: [
      'مفيش مكتبة حالة عالمية. السيرفر هو مصدر الحقيقة، وكل صفحة بتجيب اللي بتعرضه وقت ما تفتح. لو المشروع كبر وبدأت تحتاج كاش ومزامنة، الخطوة الطبيعية React Query مش Redux.',
      'في مكان واحد بس بيكلم الشبكة: دالة واحدة بتضيف credentials وبتفك أخطاء الـAPI لنوع واحد، فكل صفحة تعرف تتعامل مع 401 من غير ما تكرر كود.',
      'كل نص في ملف واحد بالعربي والإنجليزي. والعربي مش نسخة تانية من الموقع: نفس الشاشة، والاتجاه بيتقلب بالخصائص المنطقية (ms وpe وstart) بدل يمين وشمال ثابتين.',
      'الأرقام بتفضل لاتينية في العربي، لأن ده اللي التطبيقات المصرية بتعمله والناس متعودة عليه.',
      'خط Cairo للعربي وInter للإنجليزي، والثيم الغامق بيتقلب بكلاس على الصفحة، والاختيار محفوظ.',
    ],
    files: ['frontend/src/App.tsx', 'frontend/src/context/AppContext.tsx', 'frontend/src/lib/api.ts', 'frontend/src/i18n/messages.ts', 'frontend/src/pages/'],
    qa: [
      {
        q: 'ليه مش Redux؟',
        a: 'لأن مفيش حالة مشتركة كتير: المستخدم واللغة والثيم. الباقي بيانات جاية من السيرفر وبتتعرض زي ما هي. Redux كان هيزود كود من غير ما يحل مشكلة عندي.',
      },
      {
        q: 'إزاي بتعمل RTL من غير ما تعمل نسخة تانية من الموقع؟',
        a: 'بستخدم الخصائص المنطقية: بدل margin-left بكتب ms، وبدل padding-right بكتب pe. المتصفح بيقلبها لوحده لما الاتجاه يبقى rtl، فالشاشة واحدة والكود واحد.',
      },
      {
        q: 'إيه اللي بيحصل لما الجلسة تنتهي وانت في نص الشاشة؟',
        a: 'أي طلب بيرجع 401، والواجهة بتمسكها وترجعك لشاشة الدخول. مفيش شاشة بتفضل فاضية من غير ما تعرف السبب.',
      },
    ],
    trap:
      'لو سألك عن الأداء: الشاشة الأولى بتتحمل مرة، وبعدها التنقل بين الصفحات مش بيعمل تحميل جديد للموقع كله، لأن كل حاجة صفحة واحدة والملفات مقسومة.',
  },
  {
    id: 'assistant',
    num: '٠٥',
    title: 'المساعد',
    oneLiner: 'الأرقام بتتحسب، والكلام بيتصاغ حوالين الأرقام.',
    icon: Sparkles,
    what:
      'المساعد بيمر من نقطة واحدة: دالة بتاخد السؤال، ولقطة من بيانات المستخدم، واللغة، وبترجع الرد والمصادر والاقتراحات. اللقطة بتتبني مرة واحدة من صفوف المستخدم، ونفس اللقطة بتغذي الرئيسية والتحليلات، فالرقم في الشاشة والرقم في الجواب مستحيل يختلفوا. ورا الدالة دي فيه مسارين: موديل Gemini لما المفتاح موجود، ومسار القوالب لما لأ.',
    why: [
      'الرقم مش بيطلع من الموديل في أي مسار. بيتحسب في السيرفر من الداتابيز، وبيتبعت في اللقطة، وتعليمات الموديل مكتوب فيها صريح إنه ما يستخدمش غير الأرقام اللي في اللقطة دي.',
      'لو المفتاح مش موجود، أو النت قطع، أو الحصة خلصت، أو الرد رجع فاضي: بيرجع تلقائي لمطابقة الكلمات. سؤال بيتقارن بكلمات لكل نية، والنية اللي بتاخد أعلى تطابق هي اللي بتكتب الجواب من نفس الأرقام. النهاردة كل جواب طالع من المسار ده، لأنه مفيش مفتاح متظبط.',
      'شرائح المصادر تحت الجواب بتتولد من اللقطة مش من الموديل، فمهما صاغ، الشرائح بتشاور على نفس الأرقام اللي اتبعتت له.',
      'المفتاح على السيرفر في متغير بيئة، مش في الكود ولا في المتصفح، عشان ما يتسربش مع الريبو.',
      'المحادثات بتتخزن، فتقدر ترجع لمحادثة قديمة وتشوف سألت إيه واتقالك إيه.',
    ],
    files: ['backend/app/ai/provider.py', 'backend/app/ai/snapshot.py', 'backend/app/ai/assistant.py', 'backend/app/api/ai.py'],
    qa: [
      {
        q: 'إيه اللي بيمنع الموديل يخترع رقم؟',
        a: 'إنه مش بيسأل الداتابيز. الأرقام بتتحسب الأول وبتتحط في الطلب، والتعليمات بتمنعه يستخدم غيرها، ومهمته يصيغ. ولو صياغته خرفت رقم، الشرائح اللي تحت الجواب بتوريك المصدر وتقدر تتأكد من الشاشة. ولو الرد طلع فاضي أو النداء فشل، مفيش جواب بيطلع من غير أرقام: بيرجع للقالب.',
      },
      {
        q: 'ليه مش مجرد نداء لموديل وخلاص؟',
        a: 'لأن الشات العادي بيخترع أرقام وبيبقى مقنع وهو غلط. أنا عايز جواب فيه رقمي أنا، وأقدر أوريك منين جبته. الصياغة ممكن تيجي من موديل، لكن الحساب لازم يكون بتاعي.',
      },
      {
        q: 'الموديل شغال دلوقتي؟',
        a: 'لأ، ومتقولهاش. المسار متبني ومكتوب ومربوط، بس مفيش مفتاح متظبط على السيرفر، فكل جواب دلوقتي طالع من القالب على نفس الأرقام. والمفتاح المجاني محتاج تفعيل فاتورة على حساب جوجل، وده قرار صاحب الحساب مش قرار الكود. اللي أقدر أقوله بثقة: الطبقة جاهزة، والتبديل سطر واحد في الإعدادات.',
      },
      {
        q: 'إزاي بتختبر حاجة زي دي؟',
        a: 'بأدخل بيانات معروفة، بسأل سؤال، وبتأكد إن الرقم اللي في الرد هو نفس الرقم اللي في الداتابيز. التست مش بتقول "الرد حلو"، بتقول "الرد مطابق للأرقام".',
      },
    ],
    status:
      'آخر تحديث للصفحة: ٢٣ ديسمبر ٢٠٢٦. المساعد دلوقتي شغال على مسار القوالب: الأرقام محسوبة من بياناتك والجواب مكتوب من القالب. مسار الموديل موجود في الكود وجاهز للاستخدام، بس مفيش مفتاح متظبط على السيرفر، فمش شغال النهاردة.',
    trap:
      'لو حد قالك "ده مش AI"، متدافعش. قول: ده مساعد مربوط ببياناتك، والأرقام محسوبة والكلام مصاغ. وده أنفع من موديل بيتكلم بثقة وهو مش عارف مصاريفك.',
  },
]

const HARD_QUESTIONS: QA[] = [
  {
    q: 'ليه FastAPI مش Node؟',
    a: 'لأن الحسابات بايثون: pandas وNumPy وscikit-learn. لو فصلت السيرفر بلغة تانية هحتاج خدمة تانية للتحليلات. طالما الأرقام هي قلب المشروع، خليها لغة واحدة.',
  },
  {
    q: 'ليه خدمة واحدة مش واجهة وسيرفر منفصلين؟',
    a: 'عنوانين يعني CORS وديبلويين وحاجتين تعطلوا. خدمة واحدة بتقدم الاتنين، والكوكي same-origin، فمقدر أخليها httpOnly من غير لف.',
  },
  {
    q: 'إيه أصعب باج قابلته؟',
    a: 'توقع المصاريف طلع ٢١ ألف لواحد عمره ما صرف فوق ٧ آلاف. الريجريشن كان سليم رياضياً، بس ست شهور مليانة ضجة خلت الخط المستقيم يتطرف بره. الحل: قارن الموديل ببساطة (متوسط آخر تلات شهور) على شهر محجوز، ولو كسبش أو طلع رقم بره اللي اتصرف فعلاً، استخدم المتوسط وقول إنك عملت كده.',
  },
  {
    q: 'إزاي تعرف إن التوقع بتاعك كويس؟',
    a: 'بختبره: أدرّب على كل الشهور ما عدا الأخير، أتوقع الأخير، وأقارن الغلط بغلط طريقة مفيش فيها موديل. الموديل ما بيستخدمش غير لو كسب. ولو خسر، الواجهة بتقول "محسوب من آخر تلات شهور" بدل ما تدّعي إن موديل عملها.',
  },
  {
    q: 'إيه اللي مش جاهز؟',
    a: 'مفيش دومين مخصص، مفيش نسخ احتياطي مجدول، مفيش مراقبة أخطاء، والـrate limit في الذاكرة. والمساعد لسه على مسار القوالب لأن مفيش مفتاح موديل متظبط. وكلهم معروفين ومكتوبين، مش حاجة هتكتشفها في الانترفيو.',
  },
  {
    q: 'لو رجعلك المشروع ده تاني، هتبدأ بإيه؟',
    a: 'بالميجريشن من أول يوم، وبجلسات في الداتابيز عشان أقدر ألغي جلسة واحدة، وبمراقبة أخطاء قبل أي حاجة شكلها حلو.',
  },
]

const DEMO: { title: string; body: string }[] = [
  {
    title: 'التست اللي بيثبت العزل',
    body: 'شغّل التستات، ووريهم التست اللي بتعمل حسابين وبتأكد إن التاني مش قادر يلمس صفوف الأول. دي الحاجة اللي أي حد بيشتغل في باك إند بيحترمها.',
  },
  {
    title: 'مصدر الجواب',
    body: 'اسأل المساعد سؤال عن مصاريفك، وبعدها افتح شاشة الفلوس ووريهم نفس الرقم. الشرائح اللي تحت الجواب هي الفرق بين ده وبين شات.',
  },
  {
    title: 'العربي',
    body: 'قلب الشاشة للعربي: نفس الشاشة، نفس الأرقام، اتجاه اتقلب لوحده. متقولش "عملت نسخة عربية"، قول "العربي لغة أولى".',
  },
]

/** A quiet section label. No letter-spacing: Arabic letters are joined, so tracking them looks broken. */
function Label({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`text-[11.5px] font-semibold text-navy-400 dark:text-navy-500 ${className}`}>{children}</p>
  )
}

function LayerCard({ layer }: { layer: Layer }) {
  const Icon = layer.icon
  return (
    <section id={layer.id} className="scroll-mt-24">
      <div className="card overflow-hidden">
        <header className="flex items-start gap-4 border-b border-navy-900/[0.07] p-6 dark:border-white/[0.08]">
          <span className="num grid h-11 w-11 shrink-0 place-items-center rounded-[10px] border border-navy-900/[0.08] bg-navy-50 text-[13px] font-semibold text-navy-500 dark:border-white/[0.10] dark:bg-white/[0.05] dark:text-navy-300">
            {layer.num}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Icon size={16} className="text-green-600 dark:text-green-400" strokeWidth={1.9} />
              <h2 className="text-[1.35rem] leading-tight font-bold tracking-[-0.01em] text-navy-900 dark:text-white">
                {layer.title}
              </h2>
            </div>
            <p className="mt-1 text-[13px] leading-6 text-green-700 dark:text-green-400">{layer.oneLiner}</p>
          </div>
        </header>

        <div className="space-y-6 p-6">
          {layer.status && (
            <div className="flex items-start gap-2.5 rounded-[12px] border border-green-500/25 bg-green-50/70 px-4 py-3 dark:border-green-400/20 dark:bg-green-400/[0.06]">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-green-500" />
              <p className="text-[13px] leading-7 text-green-900 dark:text-green-200">{layer.status}</p>
            </div>
          )}
          <p className="text-[15px] leading-8 text-navy-700 dark:text-navy-200">{layer.what}</p>

          <div>
            <h3 className="mb-3"><Label>ليه معمولة كده</Label></h3>
            <ul className="space-y-2.5">
              {layer.why.map((item) => (
                <li key={item} className="flex gap-2.5">
                  <Check size={15} className="mt-1.5 shrink-0 text-green-500" strokeWidth={2.4} />
                  <span className="text-[14px] leading-7 text-navy-700 dark:text-navy-200">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="me-1"><Label>الملفات</Label></span>
            {layer.files.map((file) => (
              <code
                key={file}
                dir="ltr"
                className="rounded-md border border-navy-900/[0.08] bg-navy-50 px-2 py-1 text-[11.5px] font-medium text-navy-500 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-navy-300"
              >
                {file}
              </code>
            ))}
          </div>

          <div className="space-y-3">
            <h3 className="mb-3"><Label>اللي بيتسأل عليه</Label></h3>
            {layer.qa.map((item) => (
              <div key={item.q} className="rounded-[12px] border border-navy-900/[0.07] dark:border-white/[0.08]">
                <div className="flex items-start gap-2.5 border-b border-navy-900/[0.05] px-4 py-3 dark:border-white/[0.06]">
                  <MessageSquareQuote size={15} className="mt-1 shrink-0 text-navy-300 dark:text-navy-500" strokeWidth={2} />
                  <p className="text-[14px] leading-7 font-semibold text-navy-900 dark:text-white">{item.q}</p>
                </div>
                <p className="border-s-2 border-green-500/70 px-4 py-3 text-[14px] leading-8 text-navy-700 dark:border-green-400/60 dark:text-navy-200">
                  {item.a}
                </p>
              </div>
            ))}
          </div>

          <div className="flex gap-2.5 rounded-[12px] bg-amber-50/70 p-4 dark:bg-amber-400/[0.07]">
            <TriangleAlert size={16} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" strokeWidth={2} />
            <p className="text-[13.5px] leading-7 text-amber-900 dark:text-amber-200">{layer.trap}</p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default function CodeGuide() {
  const [active, setActive] = useState(LAYERS[0].id)
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const sections = LAYERS.map((layer) => document.getElementById(layer.id)).filter(
      (el): el is HTMLElement => el !== null,
    )
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (visible) setActive(visible.target.id)
      },
      { rootMargin: '-96px 0px -60% 0px', threshold: 0 },
    )
    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  function goTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div ref={container} dir="rtl" style={{ fontFamily: 'var(--font-arabic)' }} className="space-y-5 text-right">
      {/* Hero: the answer he says out loud */}
      <div className="relative overflow-hidden rounded-[18px] bg-navy-900 p-7 text-white shadow-[var(--shadow-card)] dark:bg-navy-900/70 dark:ring-1 dark:ring-white/[0.08]">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -start-24 h-64 w-64 rounded-full bg-green-500/20 blur-3xl"
        />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium tracking-[0.08em] text-green-300 uppercase">
            <Code2 size={14} strokeWidth={2.2} />
            <span>دليل الكود · للانترفيو</span>
          </div>
          <h1 className="mt-3 text-[1.7rem] leading-tight font-bold tracking-[-0.02em] sm:text-[2rem]">
            LIFE OS من جوه، طبقة طبقة
          </h1>
          <p className="mt-2 max-w-2xl text-[13.5px] leading-7 text-navy-200">
            خمس طبقات: البيانات، الـAPI، المصادقة، الواجهة، والمساعد. كل طبقة بتقولك بتعمل إيه، وليه معمولة كده، والسؤال اللي بيتسأل عليها
            والجواب اللي تقوله بكلامك.
          </p>

          <div className="mt-6 rounded-[14px] border border-white/[0.10] bg-white/[0.05] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="shrink-0 text-[13px] font-semibold whitespace-nowrap text-green-300">الرد في ٩٠ ثانية</h2>
              <span className="hidden text-end text-[11px] text-navy-300 sm:inline">احفظه بالمعنى، متحفظهوش بالحرف</span>
            </div>
            <p className="mt-2.5 text-[14.5px] leading-8 text-navy-100">
              «أنا عملت LIFE OS: تطبيق ويب بيجمع المهام والفلوس والعادات والأهداف في مكان واحد، وفيه مساعد بيجاوب من بيانات المستخدم نفسه مش
              من كلام عام. الواجهة React وTypeScript، والسيرفر FastAPI بـSQLAlchemy على Postgres، والاتنين بيتقدموا من خدمة واحدة، فمفيش CORS
              وفي ديبلوي واحد. الجزء اللي أنا فخور بيه إن كل رقم في التطبيق محسوب من الداتابيز، والمساعد بيعرض المصدر تحت كل جواب. وفيه ١٩
              تست، منهم واحد بيثبت إن حساب تاني مش قادر يشوف بيانات حسابك.»
            </p>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 text-[11.5px]">
            {['FastAPI + SQLAlchemy', 'React 19 + TypeScript', 'Postgres', '١١ جدول', '١٩ تست', 'عربي وإنجليزي'].map((chip) => (
              <span key={chip} className="rounded-full border border-white/[0.14] px-2.5 py-1 text-navy-200">
                {chip}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_240px]">
        {/* Layers */}
        <div className="space-y-5">
          {LAYERS.map((layer) => (
            <LayerCard key={layer.id} layer={layer} />
          ))}

          {/* Hard questions */}
          <section id="hard" className="scroll-mt-24">
            <div className="card p-6">
              <h2 className="text-[1.35rem] leading-tight font-bold tracking-[-0.01em] text-navy-900 dark:text-white">
                أسئلة صعبة، وجوابها
              </h2>
              <p className="mt-1 text-[13px] leading-6 text-navy-400">
                دي الأسئلة اللي بتيجي بعد ما تقول إنك عملت المشروع. الجواب قصير ومحدد، ومفيهوش مبالغة.
              </p>
              <div className="mt-5 divide-y divide-navy-900/[0.07] dark:divide-white/[0.08]">
                {HARD_QUESTIONS.map((item) => (
                  <div key={item.q} className="py-4 first:pt-0 last:pb-0">
                    <p className="text-[14px] leading-7 font-semibold text-navy-900 dark:text-white">{item.q}</p>
                    <p className="mt-1.5 text-[14px] leading-8 text-navy-600 dark:text-navy-300">{item.a}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Live demo */}
          <section id="demo" className="scroll-mt-24">
            <div className="card p-6">
              <h2 className="text-[1.35rem] leading-tight font-bold tracking-[-0.01em] text-navy-900 dark:text-white">
                تلات حاجات تعرضها لو قالك «وريني»
              </h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {DEMO.map((item, index) => (
                  <div
                    key={item.title}
                    className="rounded-[12px] border border-navy-900/[0.07] p-4 dark:border-white/[0.08]"
                  >
                    <span className="num text-[11px] font-semibold text-green-600 dark:text-green-400">
                      {['١', '٢', '٣'][index]}
                    </span>
                    <h3 className="mt-1 text-[13.5px] font-semibold text-navy-900 dark:text-white">{item.title}</h3>
                    <p className="mt-1.5 text-[13px] leading-7 text-navy-600 dark:text-navy-300">{item.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Index */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 space-y-3">
            <div className="card p-4">
              <p className="mb-2.5"><Label>الطبقات</Label></p>
              <nav className="space-y-0.5">
                {[...LAYERS.map((layer) => ({ id: layer.id, num: layer.num, title: layer.title })), { id: 'hard', num: '٠٦', title: 'أسئلة صعبة' }, { id: 'demo', num: '٠٧', title: 'اعرض إيه' }].map(
                  (item) => {
                    const isActive = active === item.id
                    return (
                      <button
                        key={item.id}
                        onClick={() => goTo(item.id)}
                        className={`flex w-full items-center gap-2 rounded-[8px] px-2 py-1.5 text-start text-[12.5px] transition-colors duration-150 ${
                          isActive
                            ? 'bg-navy-900/[0.05] font-semibold text-navy-900 dark:bg-white/[0.08] dark:text-white'
                            : 'font-medium text-navy-500 hover:bg-navy-900/[0.03] hover:text-navy-900 dark:text-navy-400 dark:hover:bg-white/[0.05] dark:hover:text-white'
                        }`}
                      >
                        <span className={`num text-[10.5px] ${isActive ? 'text-green-600 dark:text-green-400' : 'text-navy-300 dark:text-navy-600'}`}>
                          {item.num}
                        </span>
                        <span className="truncate">{item.title}</span>
                        {isActive && <ArrowLeft size={12} className="ms-auto text-green-600 dark:text-green-400" />}
                      </button>
                    )
                  },
                )}
              </nav>
            </div>
            <div className="rounded-[12px] border border-navy-900/[0.07] bg-white/60 p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
              <p className="text-[12px] leading-6 text-navy-500 dark:text-navy-400">
                لو نسيت حاجة في الانترفيو، ارجع للصفحة دي من القايمة. مش محتاج تحفظ، محتاج تفهم الطبقة وتقولها بكلامك.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
