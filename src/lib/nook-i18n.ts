// English / Arabic strings for Architectly. English lives in nook-data.ts;
// this file holds the UI dictionary and the Arabic versions of domain data.
import type { Concept, GuideReply, SiteContent } from "@/lib/nook-data";

export type Lang = "en" | "ar";

const UI = {
  "nav.benefits": ["Why Architectly", "لماذا اركيتكتلي"],
  "nav.how": ["How it works", "كيف يعمل"],
  "nav.studio": ["Studio", "الاستوديو"],
  "nav.faq": ["FAQ", "الأسئلة الشائعة"],
  "nav.page": ["Page", "صفحة"],
  "nav.skip": ["Skip to content", "انتقل إلى المحتوى"],
  "nav.top": ["Architectly, back to top", "اركيتكتلي، العودة للأعلى"],
  "nav.editor": ["Site editor", "محرر الموقع"],
  "nav.save": ["Save project", "احفظ مشروعك"],
  "nav.profile": ["Profile", "الملف"],
  "nav.openMenu": ["Open menu", "فتح القائمة"],
  "nav.closeMenu": ["Close menu", "إغلاق القائمة"],
  "nav.sections": ["Sections", "الأقسام"],
  "nav.lang": ["العربية", "English"],
  "nav.langLabel": ["Switch to Arabic", "التبديل إلى الإنجليزية"],
  "brand": ["Architectly", "اركيتكتلي"],
  "chip.walk": ["Walk through every room", "تجوّل في كل الغرف"],
  "chip.ai": ["AI in every window", "ذكاء اصطناعي في كل نافذة"],
  "chip.photo": ["Your furniture, real size", "أثاثك بمقاسه الحقيقي"],

  "hero.start": ["Start designing", "ابدأ التصميم"],
  "hero.how": ["How it works", "كيف يعمل"],
  "hero.rooms": ["Rooms in your project", "غرف مشروعك"],
  "hero.floor": ["Floor to finish", "أرضيات للتشطيب"],
  "hero.walls": ["Walls to paint", "جدران للدهان"],
  "art.title": ["An apartment room being finished", "غرفة في شقة قيد التشطيب"],
  "art.desc": [
    "An isometric room: the left wall is still a blueprint outline with a 4.6 metre dimension line, the right wall and floor are finished in your current concept colours with a sofa, plant and pendant lamp.",
    "غرفة بمنظور متساوي القياس: الجدار الأيسر ما زال مخططًا بخط قياس 4.6 متر، والجدار الأيمن والأرضية مشطّبان بألوان تصميمك الحالي مع أريكة ونبتة ومصباح معلّق.",
  ],
  "art.m": ["m", "م"],

  "benefits.title": ["Less guessing. More finished rooms.", "تخمين أقل. غرف منجزة أكثر."],
  "how.title": ["How it works", "كيف يعمل"],
  "how.1.t": ["Pick a feeling", "اختر الإحساس"],
  "how.1.b": ["Choose a starting concept, then talk it through with the design guide or tap swatches until it fits.", "اختر تصميمًا مبدئيًا، ثم ناقشه مع مرشد التصميم أو جرّب الألوان حتى يناسبك."],
  "how.1.c": ["Open concepts", "افتح التصاميم"],
  "how.2.t": ["Measure your rooms", "قِس غرفك"],
  "how.2.b": ["Type dimensions or measure from a photo or drawing. Each room becomes an orbitable 3D shell.", "اكتب الأبعاد أو قِسها من صورة أو مخطط. تتحول كل غرفة إلى مجسّم ثلاثي الأبعاد يمكن تدويره."],
  "how.2.c": ["Measure a room", "قِس غرفة"],
  "how.3.t": ["Follow the plan", "اتبع الخطة"],
  "how.3.b": ["Answer a few choices, see a budget range, then follow fifteen stages in the order the trade works. Tick milestones, check the shopping list, and grab tips before you start.", "أجب عن بعض الاختيارات، واطّلع على نطاق الميزانية، ثم اتبع خمس عشرة مرحلة بترتيب الصنعة. أنجز المحطات، راجع قائمة المشتريات، واطّلع على النصائح قبل البدء."],
  "how.3.c": ["See the plan", "اعرض الخطة"],
  "how.4.t": ["Hire rated pros, or ask an advisor", "اختر منفذين بتقييمات أو اسأل مستشارًا"],
  "how.4.b": ["Each step links to workers, engineers, design & consultancy offices, finishing offices and shops: request quotes, then rate them when the job is done. An advisor can also call you back.", "كل مرحلة مرتبطة بصنايعية ومهندسين ومكاتب تصميم واستشارات ومكاتب تشطيب ومتاجر: اطلب عروض أسعار ثم قيّمهم بعد التنفيذ. ويمكن أن يتصل بك مستشار أيضًا."],
  "how.4.c": ["Find pros", "ابحث عن منفذين"],

  "studio.title": ["Your finishing studio", "استوديو التشطيب الخاص بك"],
  "studio.concept": ["1 · Concept", "١ · التصميم"],
  "studio.space": ["2 · Rooms & 3D", "٢ · الغرف والعرض ثلاثي الأبعاد"],
  "studio.plan": ["3 · Plan & materials", "٣ · الخطة والمواد"],
  "faq.title": ["Questions, answered", "إجابات أسئلتك"],
  "cta.title": ["Your keys are in hand. Let's finish the rest.", "المفاتيح في يدك. لننهِ الباقي معًا."],
  "cta.advisor": ["Talk to an advisor", "تحدّث مع مستشار"],
  "topic.general": ["General finishing advice", "استشارة تشطيب عامة"],

  "concept.walls": ["Walls", "الجدران"],
  "concept.floor": ["Floor", "الأرضية"],
  "guide.title": ["Design guide", "مرشد التصميم"],
  "guide.badge": ["Rule-based suggestions", "اقتراحات وفق قواعد"],
  "guide.hello": ["Tell me how the space should feel — brighter, cosy, calm, modern, more wood, or on a budget.", "أخبرني كيف تريد أن يبدو المكان — أكثر إشراقًا، دافئًا، هادئًا، عصريًا، خشب أكثر، أو بميزانية محدودة."],
  "guide.badgeAi": ["AI assistant", "مساعد بالذكاء الاصطناعي"],
  "guide.thinking": ["Thinking…", "جارٍ التفكير…"],
  "plan.askAi": ["Ask the assistant", "اسأل المساعد"],
  "plan.askAiQ": ["Help me with the \"{s}\" step for my rooms.", "ساعدني في خطوة \"{s}\" لغرفي."],
  "admin.draft": ["Draft with AI", "اكتب بالذكاء الاصطناعي"],
  "admin.drafting": ["Drafting…", "جارٍ الكتابة…"],
  "admin.draftFail": ["The AI assistant isn't available on this site yet.", "مساعد الذكاء الاصطناعي غير متاح على هذا الموقع بعد."],
  "admin.draftQ": ["Write the website page titled \"{t}\". Current text: {b}", "اكتب صفحة الموقع بعنوان \"{t}\". النص الحالي: {b}"],
  "cloud.loadFail": ["Your saved project couldn't be loaded. Changes stay on this device for now.", "تعذّر تحميل مشروعك المحفوظ. تبقى التغييرات على هذا الجهاز حاليًا."],
  "cloud.saveFail": ["Your latest changes couldn't be saved to your account.", "تعذّر حفظ آخر تغييراتك في حسابك."],
  "cloud.contentFail": ["Site changes couldn't be published.", "تعذّر نشر تغييرات الموقع."],
  "auth.signInTitle": ["Sign in", "تسجيل الدخول"],
  "auth.signUpTitle": ["Create your account", "أنشئ حسابك"],
  "auth.desc": ["Your concept, rooms and checklist follow you to any device.", "يرافقك تصميمك وغرفك وقائمة مهامك على أي جهاز."],
  "auth.password": ["Password", "كلمة المرور"],
  "auth.signIn": ["Sign in", "دخول"],
  "auth.signUp": ["Create account", "إنشاء حساب"],
  "auth.toSignUp": ["New here? Create an account", "جديد هنا؟ أنشئ حسابًا"],
  "auth.toSignIn": ["Already have an account? Sign in", "لديك حساب؟ سجّل الدخول"],
  "auth.confirm": ["Check your email to confirm your account, then sign in.", "تحقق من بريدك لتأكيد حسابك، ثم سجّل الدخول."],
  "auth.signedIn": ["Signed in as {email}.", "مسجّل الدخول باسم {email}."],
  "auth.admin": ["Admin", "مشرف"],
  "auth.synced": ["Your project is saved to your account and syncs across devices.", "مشروعك محفوظ في حسابك ويتزامن عبر أجهزتك."],
  "auth.busy": ["Please wait…", "يرجى الانتظار…"],
  "auth.pwShort": ["Use at least 8 characters.", "استخدم 8 أحرف على الأقل."],
  "consult.sending": ["Sending…", "جارٍ الإرسال…"],
  "consult.sent": ["Request sent. An advisor will reach back by email or phone.", "تم إرسال طلبك. سيتواصل معك مستشار عبر البريد أو الهاتف."],
  "consult.sendFail": ["Your request couldn't be sent. Check your connection and try again.", "تعذّر إرسال طلبك. تحقق من اتصالك وحاول مجددًا."],
  "admin.refresh": ["Refresh", "تحديث"],
  "admin.loadFail": ["Requests couldn't be loaded.", "تعذّر تحميل الطلبات."],
  "guide.label": ["Describe the change you want", "صف التغيير الذي تريده"],
  "guide.ph": ["Make the bedroom feel calmer…", "اجعل غرفة النوم أكثر هدوءًا…"],
  "guide.send": ["Send to design guide", "أرسل إلى مرشد التصميم"],
  "guide.you": ["You: ", "أنت: "],
  "guide.guide": ["Guide: ", "المرشد: "],

  "space.rooms": ["Rooms", "الغرف"],
  "space.add": ["Add room", "أضف غرفة"],
  "space.roomN": ["Room", "غرفة"],
  "space.name": ["Room name", "اسم الغرفة"],
  "space.width": ["Width", "العرض"],
  "space.length": ["Length", "الطول"],
  "space.height": ["Height", "الارتفاع"],
  "space.remove": ["Remove", "حذف"],
  "space.removeQ": ["Remove {name}?", "حذف {name}؟"],
  "space.removeD": ["Its measurements leave the plan and material totals.", "ستُستبعد قياساتها من الخطة وإجمالي المواد."],
  "space.none": ["No rooms yet. Add one to start measuring.", "لا توجد غرف بعد. أضف غرفة لبدء القياس."],
  "space.floorArea": ["Floor", "الأرضية"],
  "space.wallArea": ["Walls", "الجدران"],
  "space.perimeter": ["Perimeter", "المحيط"],
  "space.upload": ["Upload photo, drawing or video", "ارفع صورة أو مخططًا أو فيديو"],
  "space.undo": ["Undo line", "تراجع عن الخط"],
  "space.badType": ["Choose a photo, a drawing image or a video.", "اختر صورة أو صورة مخطط أو فيديو."],
  "space.tooBig": ["That image is over 12 MB. Try a smaller export.", "حجم الصورة أكبر من 12 ميغابايت. جرّب نسخة أصغر."],
  "space.readErr": ["The image couldn't be read.", "تعذّرت قراءة الصورة."],
  "space.surface": ["Measuring surface. Click two points to draw a line.", "سطح القياس. انقر نقطتين لرسم خط."],
  "space.imgAlt": ["Your uploaded room", "صورة غرفتك المرفوعة"],
  "space.refLen": ["Reference line length (m)", "طول الخط المرجعي (م)"],
  "space.refIs": ["Orange line is your reference.", "الخط البرتقالي هو المرجع."],
  "space.refFirst": ["Draw the reference first — a door is often 0.90 m wide.", "ارسم الخط المرجعي أولًا — عرض الباب غالبًا 0.90 م."],
  "space.videoTooBig": ["That video is over 60 MB. Trim it to the part showing the wall.", "حجم الفيديو أكبر من 60 ميغابايت. قصّه إلى الجزء الذي يظهر فيه الجدار."],
  "space.videoErr": ["This video can't be played here. Take a screenshot of the wall and upload that instead.", "لا يمكن تشغيل هذا الفيديو هنا. التقط صورة شاشة للجدار وارفعها بدلًا منه."],
  "space.videoLabel": ["Your uploaded video", "الفيديو المرفوع"],
  "space.useFrame": ["Measure this frame", "قِس هذه اللقطة"],
  "space.videoHint": ["Pause where a wall faces the camera straight on, then measure that frame.", "أوقف الفيديو عند لقطة يواجه فيها الجدار الكاميرا مباشرة، ثم قِس تلك اللقطة."],
  "space.line": ["Line", "خط"],
  "space.useAs": ["Use as", "استخدم كـ"],
  "space.drop": ["Add a straight-on wall photo, a floor-plan image or a walkthrough video to measure from", "أضف صورة مواجهة لجدار أو صورة مخطط أرضي أو فيديو جولة للقياس منه"],
  "3d.left": ["Rotate left", "تدوير لليسار"],
  "3d.right": ["Rotate right", "تدوير لليمين"],
  "3d.fail": ["3D preview isn't available in this browser.", "العرض ثلاثي الأبعاد غير متاح في هذا المتصفح."],
  "3d.label": ["3D view of {name}: {w} by {l} metres, {h} metres high", "عرض ثلاثي الأبعاد لـ{name}: {w} × {l} متر، بارتفاع {h} متر"],

  "plan.progress": ["Milestones complete", "المحطات المنجزة"],
  "plan.of": ["of", "من"],
  "plan.pct": ["{p}% of milestones complete", "تم إنجاز {p}% من المحطات"],
  "plan.pdf": ["Download PDF", "تنزيل PDF"],
  "plan.xlsx": ["Download Excel", "تنزيل Excel"],
  "plan.xlsxErr": ["The Excel file couldn't be created.", "تعذّر إنشاء ملف Excel."],
  "plan.done": ["Done", "منجز"],
  "plan.milestones": ["Milestones", "المحطات"],
  "plan.tips": ["Tips & tricks", "نصائح وحيل"],
  "plan.ask": ["Ask an advisor about this step", "اسأل مستشارًا عن هذه الخطوة"],
  "plan.materials": ["Materials for this step", "مواد هذه الخطوة"],
  "plan.or": [" or ", " أو "],
  "plan.list": ["Shopping list", "قائمة المشتريات"],
  "plan.summary": ["{r} rooms · {f} m² floor · {w} m² walls · {p} m perimeter", "{r} غرف · {f} م² أرضيات · {w} م² جدران · {p} م محيط"],
  "plan.step": ["Step", "الخطوة"],
  "plan.material": ["Material", "المادة"],
  "plan.qty": ["Qty", "الكمية"],
  "plan.basis": ["Basis", "أساس الحساب"],
  "plan.buy": ["Where to buy", "أين تشتري"],
  "plan.yes": ["Yes", "نعم"],
  "plan.no": ["No", "لا"],
  "plan.room": ["Room", "الغرفة"],
  "plan.sheetMat": ["Materials", "المواد"],
  "plan.sheetMs": ["Milestones", "المحطات"],
  "plan.sheetRooms": ["Rooms", "الغرف"],
  "plan.milestone": ["Milestone", "المحطة"],

  "consult.title": ["Ask an advisor", "اسأل مستشارًا"],
  "consult.about": ["About", "بخصوص"],
  "consult.name": ["Name", "الاسم"],
  "consult.email": ["Email", "البريد الإلكتروني"],
  "consult.phone": ["Phone", "الهاتف"],
  "consult.msg": ["What do you need help with?", "بماذا تحتاج المساعدة؟"],
  "consult.cancel": ["Cancel", "إلغاء"],
  "consult.submit": ["Request a call back", "اطلب معاودة الاتصال"],
  "consult.badEmail": ["Enter a valid email address.", "أدخل بريدًا إلكترونيًا صحيحًا."],
  "consult.badPhone": ["Enter a phone number with at least 7 digits.", "أدخل رقم هاتف من 7 أرقام على الأقل."],
  "consult.ok": ["Request saved. An advisor will reach back by email or phone.", "تم حفظ طلبك. سيتواصل معك مستشار عبر البريد أو الهاتف."],
  "consult.fail": ["Your request couldn't be saved in this browser. Keep this page open and try again.", "تعذّر حفظ طلبك في هذا المتصفح. أبقِ الصفحة مفتوحة وحاول مجددًا."],

  "store.note": ["Stored in this browser", "محفوظ في هذا المتصفح"],
  "store.detail": [
    "Your concept, rooms, checklist and requests are kept in this browser only. They aren't shared with other people, aren't synced to other browsers or devices, are visible to anyone using this browser profile, and are removed if browser data is cleared.",
    "يُحفظ تصميمك وغرفك وقائمة المهام والطلبات في هذا المتصفح فقط. لا تتم مشاركتها مع أشخاص آخرين، ولا تتم مزامنتها مع متصفحات أو أجهزة أخرى، ويمكن لأي شخص يستخدم ملف المتصفح هذا رؤيتها، وتُحذف عند مسح بيانات المتصفح.",
  ],
  "store.failed": ["Your latest changes couldn't be saved in this browser. Keep this page open to avoid losing them.", "تعذّر حفظ آخر تغييراتك في هذا المتصفح. أبقِ الصفحة مفتوحة حتى لا تفقدها."],
  "store.unreadable": ["Saved data couldn't be loaded, so new changes are kept only while this page is open.", "تعذّر تحميل البيانات المحفوظة، لذا تُحتفظ التغييرات الجديدة فقط ما دامت الصفحة مفتوحة."],

  "acct.titleNew": ["Save your project", "احفظ مشروعك"],
  "acct.titleYou": ["Your project", "مشروعك"],
  "acct.descNew": ["Add your name and email to keep your concept, rooms and checklist on this device.", "أضف اسمك وبريدك للاحتفاظ بتصميمك وغرفك وقائمة مهامك على هذا الجهاز."],
  "acct.descYou": ["Signed in as {name} on this device.", "مسجّل باسم {name} على هذا الجهاز."],
  "acct.signOut": ["Sign out", "تسجيل الخروج"],
  "acct.update": ["Update profile", "تحديث الملف"],
  "acct.create": ["Create profile", "إنشاء ملف"],
  "acct.welcome": ["Welcome, {name}. Your project is saved here.", "أهلًا {name}. مشروعك محفوظ هنا."],
  "acct.friend": ["friend", "صديقنا"],
  "acct.fail": ["Your profile couldn't be saved in this browser.", "تعذّر حفظ ملفك في هذا المتصفح."],

  "admin.desc": ["Changes appear on the page immediately. You're editing the {lang} version.", "تظهر التغييرات على الصفحة فورًا. أنت تعدّل النسخة {lang}."],
  "admin.langName": ["English", "العربية"],
  "admin.hero": ["Hero & benefits", "الواجهة والمزايا"],
  "admin.faq": ["FAQ", "الأسئلة"],
  "admin.pages": ["Pages", "الصفحات"],
  "admin.requests": ["Requests", "الطلبات"],
  "admin.eyebrow": ["Eyebrow", "العنوان التمهيدي"],
  "admin.headline": ["Headline", "العنوان الرئيسي"],
  "admin.intro": ["Intro", "المقدمة"],
  "admin.benefit": ["Benefit", "ميزة"],
  "admin.benefitTitle": ["title", "العنوان"],
  "admin.benefitText": ["text", "النص"],
  "admin.restore": ["Restore defaults", "استعادة الافتراضي"],
  "admin.restoreQ": ["Restore the original text?", "استعادة النص الأصلي؟"],
  "admin.restoreD": ["Hero, benefits, FAQ and pages return to their defaults for this language.", "ستعود الواجهة والمزايا والأسئلة والصفحات إلى الافتراضي لهذه اللغة."],
  "admin.restoreBtn": ["Restore", "استعادة"],
  "admin.question": ["Question", "سؤال"],
  "admin.answer": ["Answer", "الإجابة"],
  "admin.delete": ["Delete", "حذف"],
  "admin.deleteQ": ["Delete {what}?", "حذف {what}؟"],
  "admin.thisQ": ["this question", "هذا السؤال"],
  "admin.addQ": ["Add question", "أضف سؤالًا"],
  "admin.newQ": ["New question", "سؤال جديد"],
  "admin.noPages": ["No extra pages yet. New pages appear as sections and in the top navigation.", "لا توجد صفحات إضافية بعد. تظهر الصفحات الجديدة كأقسام وفي القائمة العلوية."],
  "admin.untitled": ["Untitled page", "صفحة بلا عنوان"],
  "admin.title": ["Title", "العنوان"],
  "admin.body": ["Body", "المحتوى"],
  "admin.published": ["Published", "منشورة"],
  "admin.deletePage": ["Delete page", "حذف الصفحة"],
  "admin.pageQ": ["page \"{t}\"", "الصفحة \"{t}\""],
  "admin.createPage": ["Create page", "إنشاء صفحة"],
  "admin.newPageT": ["Our story", "قصتنا"],
  "admin.newPageB": ["Write this page's content here.", "اكتب محتوى هذه الصفحة هنا."],
  "admin.noReq": ["No consultation requests yet.", "لا توجد طلبات استشارة بعد."],
  "admin.noName": ["No name", "بدون اسم"],
  "admin.markDone": ["Mark contacted", "تم التواصل"],
  "admin.thisReq": ["this request", "هذا الطلب"],
  "status.New": ["New", "جديد"],
  "status.Contacted": ["Contacted", "تم التواصل"],
} as const satisfies Record<string, readonly [string, string]>;

export type UiKey = keyof typeof UI;

export function translate(lang: Lang, key: UiKey, vars?: Record<string, string | number>): string {
  let s: string = UI[key][lang === "ar" ? 1 : 0];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Western digits stay in both languages so measurements read consistently. */
export function fmt(n: number, digits = 1): string {
  return n.toFixed(digits);
}

// ---------- Arabic domain data ----------

export const DEFAULT_CONTENT_AR: SiteContent = {
  heroEyebrow: "من الطوب أو المحارة إلى السكن الجاهز",
  heroTitle: "شطّب بيتك بثقة، خطوة بعد خطوة.",
  heroBody:
    "يحوّل اركيتكتلي الشقة على الطوب أو المحارة إلى خطة يمكنك اتباعها فعلًا: تصميم تستطيع تعديله، وغرفة ثلاثية الأبعاد مبنية من قياساتك، وقائمة مهام تخبرك بما تشتريه قبل كل خطوة.",
  benefits: [
    { id: "b1", title: "تصميم يُصغي إليك", body: "ابدأ من إحساس معيّن، ثم بدّل الألوان والأرضيات والتشطيبات حتى يصبح التصميم لك. كل تغيير ينعكس على غرفتك ثلاثية الأبعاد وقائمة مشترياتك." },
    { id: "b2", title: "غرفك الحقيقية بثلاثة أبعاد", body: "ارفع صورة أو مخططًا، واضبط المقياس على جدار تعرف طوله، ثم قِس الباقي وشاهد الغرفة تتشكّل في عرض ثلاثي الأبعاد قابل للتدوير." },
    { id: "b3", title: "خطة مع قائمة مشتريات", body: "خمس عشرة مرحلة تشطيب بترتيب الصنعة، بمواد محسوبة على مقاسات غرفك واختياراتك، وأماكن شرائها، ونصائح. صدّرها إلى PDF أو Excel." },
  ],
  faqs: [
    { id: "f1", q: "هل أحتاج إلى حساب؟", a: "لا. كل شيء يعمل فورًا. أنشئ ملفًا عندما تريد الاحتفاظ بتصميمك وغرفك وقائمة مهامك على هذا الجهاز بين الزيارات." },
    { id: "f2", q: "ما مدى دقة القياسات من الصورة؟", a: "بقدر دقة المرجع. حدّد جدارًا أو بابًا تعرف طوله، وسيُحسب كل خط آخر بناءً عليه. الصور المواجهة والمخططات بمقياس رسم تعطي أفضل النتائج؛ وتأكد دائمًا من القصّات المهمة بشريط القياس." },
    { id: "f3", q: "كيف تُحسب كميات المواد؟", a: "من مساحات الأرضيات والجدران في غرفتك مع نسبة هدر. يوضّح كل بند معدّل التغطية المستخدم لتعدّله حسب المنتج الذي تختاره." },
    { id: "f4", q: "هل يمكنني التحدث مع شخص حقيقي؟", a: "نعم. لكل خطوة زر استشارة. اترك بريدك ورقم هاتفك وسيتواصل معك مستشار تشطيب بخصوص تلك الخطوة تحديدًا." },
    { id: "f6", q: "شقتي نصف تشطيب. هل تناسبني الخطة؟", a: "نعم. اختر \"نصف تشطيب\" في أول سؤال من الاختيارات، وستتحول المحارة والحلوق وتأسيس السباكة إلى مراجعات بدل أعمال، وتُحذف خاماتها." },
    { id: "f5", q: "هل يمكنني تصدير خطتي؟", a: "نزّل الخطة كاملة كملف PDF للطباعة، أو كملف Excel لمشاركتها مع مكتب التشطيب أو لمتابعة التكاليف." },
  ],
  pages: [],
};

export const CONCEPTS_AR: Record<string, Pick<Concept, "name" | "mood" | "wallLabel" | "floorLabel">> = {
  "warm-minimal": { name: "بساطة دافئة", mood: "جير ناعم، بلوط فاتح، ولا شيء زائد.", floorLabel: "ألواح بلوط فاتح", wallLabel: "جير رملي" },
  coastal: { name: "ساحل هادئ", mood: "أخضر نسيم البحر، خشب مبيّض، وكتّان.", floorLabel: "بلوط مبيّض", wallLabel: "أخضر زجاج البحر" },
  terracotta: { name: "فناء التيراكوتا", mood: "بلاط طيني، لياسة دافئة، ولمسات زيتونية.", floorLabel: "بلاط تيراكوتا", wallLabel: "لياسة طينية" },
  urban: { name: "لوفت حضري", mood: "مايكروسمنت، فولاذ داكن، وجوز.", floorLabel: "مايكروسمنت", wallLabel: "رمادي خرساني" },
};

export function conceptText(c: Concept, lang: Lang) {
  return lang === "ar" ? { ...c, ...CONCEPTS_AR[c.id] } : c;
}

/** Arabic keyword rules for the rule-based design guide. */
export function guideReplyAr(input: string): GuideReply | null {
  const s = input;
  if (/(مشرق|فاتح|واسع|صغير|إضاءة)/.test(s)) return { text: "الجدران الفاتحة والأرضية الفاتحة تجعل الغرفة الصغيرة تبدو أكبر. غيّرت الجدران إلى أبيض دافئ والأرضية إلى بلوط مبيّض.", patch: { wall: "#f4efe6", floor: "#e2d5c0" } };
  if (/(دافئ|دفء|مريح)/.test(s)) return { text: "لإحساس أدفأ انتقلنا إلى فناء التيراكوتا: لياسة طينية وأرضية بلاط تيراكوتا.", patch: {}, conceptId: "terracotta" };
  if (/(هادئ|هدوء|أخضر|طبيعة|بحر|ساحل)/.test(s)) return { text: "تم تطبيق الساحل الهادئ: جدران بلون زجاج البحر وخشب مبيّض للأرضية.", patch: {}, conceptId: "coastal" };
  if (/(عصري|حديث|صناعي|خرسان|داكن|لوفت)/.test(s)) return { text: "تم تطبيق اللوفت الحضري: جدران رمادية خرسانية وأرضية مايكروسمنت.", patch: {}, conceptId: "urban" };
  if (/(خشب|بلوط|جوز)/.test(s)) return { text: "غيّرت الأرضية إلى درجة جوز أغمق؛ والجدران كما هي.", patch: { floor: "#6f4e37" } };
  if (/(ميزانية|رخيص|تكلفة|توفير)/.test(s)) return { text: "للتوفير: استخدم الدهان بدل التشطيبات الجصية، واللامينيت بدل الخشب الصلب، وبلّط المناطق الرطبة فقط. ألوان تصميمك لم تتغير.", patch: {} };
  return null;
}

export const GUIDE_FALLBACK_AR = "جرّب كلمات مثل: مشرق، دافئ، هادئ، عصري، خشب، أو ميزانية — كل كلمة تعدّل التصميم.";
