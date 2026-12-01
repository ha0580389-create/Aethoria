# سجل استكمال مشروع Aethoria — النسخة المرجعية

> **أولوية المشروع:** هذا هو المشروع الأول والأعلى أولوية للمستخدم. المطلوب الحفاظ على شكل اللعبة الحالي الذي أعجبه، وعدم إعادة تصميمها أو استبدالها إلا بطلب واضح منه.

## رمز الاستكمال السري

\`AETHORIA-AC24-FIREBASE-PLAY-2026\`

عند كتابة هذا الرمز في محادثة جديدة، افتح هذا الملف أولًا، ثم راجع المستودع وفرع التطوير قبل إجراء أي تعديل. لا تبدأ من الصفر ولا تسأل المستخدم عن معلومات موجودة في هذا السجل.

النص المقترح لإرساله مع الرمز:

> رمز استكمال مشروع Aethoria: AETHORIA-AC24-FIREBASE-PLAY-2026. افتح سجل PROJECT_HANDOFF_AR.md في مستودع ha0580389-create/Aethoria على فرع kingdom-expansion، واقرأ آخر حالة وملفات المشروع. أكمل من آخر نقطة توقفنا عندها. المنصة النهائية التي سأستخدمها هي AppCreator24. حافظ على شكل اللعبة ورسوماتها وألوانها كما هي، ولا تغيّرها إلا إذا طلبت ذلك.

## هوية المشروع والمصدر

- الاسم الحالي في اللعبة: Aethoria.
- مستودع المستخدم: https://github.com/ha0580389-create/Aethoria
- المشروع الأصلي: https://github.com/Aminul1993/Aethoria
- فرع التطوير المعتمد: \`kingdom-expansion\`.
- رابط الفرع: https://github.com/ha0580389-create/Aethoria/tree/kingdom-expansion
- ملف اللعبة الأساسي: \`index.html\`.
- الملف الأساسي HTML واحد كبير (حوالي 730 KB)، ويستخدم JavaScript وCanvas 2D لرسم المشاهد والشخصيات والمؤثرات.
- يجب الحفاظ على تصميم Aethoria الحالي. المستخدم أعجب بالمنظر الجميل، وطلب صراحة عدم تدميره أو تغيير الشكل.
- لا تدمج الفرع في \`main\` تلقائيًا. حافظ على النسخة الأصلية منفصلة إلى أن يتم الاختبار والموافقة.

## متطلبات المستخدم الثابتة

1. لعبة ممتازة في الأداء وقابلة للنشر في Google Play وتحقيق دخل.
2. الحفاظ على الجمال البصري الحالي دون إعادة تصميم غير مطلوبة.
3. الاستمرار على AppCreator24 كمنصة لإنشاء وتغليف APK/AAB.
4. تجهيز Firebase للحسابات والحفظ السحابي.
5. إضافة اشتراكات Google Play الرسمية والتحقق منها بأمان قبل منح Premium.
6. العمل من خلال الهاتف قدر الإمكان وبشرح عملي بسيط؛ المستخدم ليس مبرمجًا محترفًا.
7. المستخدم يعتبر المشروع أهم مشروع لديه ويريد استمرارية حقيقية بين المحادثات، لا إعادة شرح كل شيء من البداية.

## ما تم إنجازه في GitHub

- تم إنشاء فرع \`kingdom-expansion\` مستقل عن \`main\`.
- تم إنشاء \`ROADMAP_AR.md\`.
- تم تعديل حلقة تشغيل اللعبة لتقليل الاستيقاظات أثناء شاشة البداية والإيقاف المؤقت ونهاية المباراة، مع استمرار التحديث أثناء اللعب.
- تمت إضافة إشعار ترخيص MIT داخل \`index.html\` للحفاظ على نسبة المشروع الأصلي.
- تمت إضافة تجهيز Firebase:
  - \`firebase.json\`
  - \`firestore.rules\`
  - \`firestore.indexes.json\`
  - \`firebase-config.js\` (قيم نموذجية فقط، تحتاج إعداد المستخدم)
  - \`firebase-client.js\`
  - \`functions/package.json\`
  - \`functions/index.js\`
  - \`functions/.env.example\`
- وظائف السيرفر التي جرى إعدادها:
  - إنشاء/حفظ/تحميل/حذف نسخة سحابية من حملة اللاعب.
  - التحقق من رمز اشتراك Google Play عبر Google Play Developer API.
  - قراءة حالة Premium.
  - استقبال إشعارات Play RTDN وإعادة التحقق من حالة الاشتراك مع Google.
  - حذف حساب Aethoria وسجلات الحساب والحفظ السحابي واستحقاق Premium ورمز الشراء المرتبط.
- تمت إضافة شاشة الحساب والحفظ السحابي والاشتراك داخل \`index.html\`.
- تمت إضافة جسر Android تجريبي في \`android-integration/AethoriaPlayBillingBridge.kt\` يستخدم Google Play Billing.
- تمت إضافة صفحة حذف الحساب \`account-deletion.html\`.
- تمت إضافة مسودة سياسة خصوصية \`privacy-policy.html\`.
- تمت إضافة دليل الإعداد العربي \`FIREBASE_PLAY_BILLING_AR.md\`.
- تمت تحديث README لشرح ملفات Firebase وGoogle Play.

## روابط الملفات المهمة

- فرع التطوير: https://github.com/ha0580389-create/Aethoria/tree/kingdom-expansion
- اللعبة: https://github.com/ha0580389-create/Aethoria/blob/kingdom-expansion/index.html
- دليل Firebase وGoogle Play: https://github.com/ha0580389-create/Aethoria/blob/kingdom-expansion/FIREBASE_PLAY_BILLING_AR.md
- سجل التطوير: https://github.com/ha0580389-create/Aethoria/blob/kingdom-expansion/ROADMAP_AR.md
- Firebase client: https://github.com/ha0580389-create/Aethoria/blob/kingdom-expansion/firebase-client.js
- Firebase config: https://github.com/ha0580389-create/Aethoria/blob/kingdom-expansion/firebase-config.js
- Cloud Functions: https://github.com/ha0580389-create/Aethoria/blob/kingdom-expansion/functions/index.js
- Firestore rules: https://github.com/ha0580389-create/Aethoria/blob/kingdom-expansion/firestore.rules
- Android Billing bridge (مرجع فقط إلى أن نعرف ما تسمح به AppCreator24): https://github.com/ha0580389-create/Aethoria/blob/kingdom-expansion/android-integration/AethoriaPlayBillingBridge.kt
- حذف الحساب: https://github.com/ha0580389-create/Aethoria/blob/kingdom-expansion/account-deletion.html
- سياسة الخصوصية: https://github.com/ha0580389-create/Aethoria/blob/kingdom-expansion/privacy-policy.html

## قرار المنصة: AppCreator24

المستخدم حسم أنه سيستخدم AppCreator24.

يجب مراعاة قيود AppCreator24 في التخطيط:

- أداة AppCreator24 الرسمية المعروضة في MCP تنشئ/تعدّل إعداد التطبيق وأقسامه، ولا تُخرج مشروع Android Studio بمصدر Native مخصص.
- عدد الأقسام يصل إلى 6.
- قسم \`url\` يقبل صفحة ويب موجودة.
- قسم \`html\` له حد 4096 حرفًا شاملًا الوسوم، بينما ملف اللعبة أكبر بكثير؛ لذلك لا تحاول لصق \`index.html\` كاملًا في خانة HTML داخل AppCreator24.
- المسار الأنسب مبدئيًا: استضافة ملف اللعبة وملفات Firebase على استضافة HTTPS (مثل GitHub Pages أو Render Static Site) ثم إضافتها في AppCreator24 كقسم \`url\` يفتح اللعبة داخل التطبيق، مع اختبار سلوك WebView والروابط الخارجية.
- إعداد AppCreator24 الحقيقي لم يتم إنشاؤه أو تعديله بعد. لا تنشئ تطبيقًا جديدًا تلقائيًا ولا تكرر الإنشاء؛ انتظر حتى نعرف هل لدى المستخدم تطبيق قائم أو سيبدأ تطبيقًا جديدًا.
- ملف Kotlin الحالي لا يمكن اعتباره مركبًا داخل APK AppCreator24. لا تدّعِ أن Google Play Billing يعمل حتى تتأكد من أن AppCreator24 يوفر تكاملًا رسميًا مع Play Billing أو يسمح بإضافة جسر Native / إضافة مخصصة.

## المسار الصحيح لإكمال الاشتراكات على AppCreator24

قبل تعديل تطبيق AppCreator24 أو وعد المستخدم بوجود دفع فعلي:

1. افحص محرر AppCreator24 واطلب من الدعم تأكيدًا مكتوبًا: هل يدعم Google Play Billing Subscriptions للمنتجات الرقمية؟ هل يوفّر JavaScript-to-native bridge أو طريقة رسمية لإضافة Billing Library؟ ما إصدار Billing Library المدعوم؟ وهل يدعم إرجاع purchaseToken وProduct ID إلى صفحة WebView؟
2. إذا كانت المنصة لا تسمح بإضافة Billing Native أو لا تقدم تكاملًا رسميًا، فالكود Kotlin الحالي لن يعمل في APK AppCreator24. لا تتجاوز ذلك بصفحة دفع خارجية أو بوابة Stripe/PayPal لبيع مزايا رقمية داخل تطبيق موزع عبر Google Play دون مراجعة سياسات الدفع؛ استخدم نظام Google Play Billing المتوافق أو اختر غلاف Android يدعمه.
3. يمكن أن تعمل خدمات Firebase Web Auth وCloud Functions من صفحة HTTPS داخل WebView إذا كان WebView يسمح باتصال HTTPS وJavaScript والوحدات ES modules، لكن يجب اختبارها على APK AppCreator24 نفسه قبل الاعتماد عليها.
4. استضف ملفات اللعبة كاملة على HTTPS. تأكد من أن \`index.html\` و\`firebase-client.js\` و\`firebase-config.js\` تُحمّل بنجاح، وأن GitHub Pages/Render يقدمان ملفات JavaScript بنوع MIME مناسب.
5. لا تجعل Firebase config وهميًا أو تضع Service Account JSON أو مفاتيح خاصة داخل HTML/JavaScript. بيانات Web App العامة مختلفة عن مفاتيح الخادم الخاصة.
6. لا تمنح Premium من قيمة محلية في المتصفح؛ يجب أن يكون استحقاق Premium صادرًا من التحقق الخادمي.
7. اختبر حفظ سحابي واستعادة على جهاز ثانٍ، وإنشاء الحساب وحذفه، وتدفق الشراء/الإلغاء/الانتهاء على مسار اختبار Google Play.

## الحالة الحقيقية: ما هو جاهز وما لم يُنجز

### ملفات موجودة على الفرع

- [x] حلقة خمول أكثر كفاءة.
- [x] حفظ ترخيص MIT.
- [x] ملفات Firebase وFirestore.
- [x] Cloud Functions للحفظ السحابي والتحقق من الاشتراك والحذف.
- [x] واجهة حساب/سحابة/اشتراك في HTML.
- [x] جسر Kotlin أولي لـ Google Play Billing.
- [x] صفحة حذف حساب خارجية.
- [x] مسودة سياسة خصوصية.
- [x] دليل إعداد باللغة العربية.

### أشياء لم يتم تفعيلها أو اختبارها بعد

- [ ] لم يتم إنشاء مشروع Firebase حقيقي للمستخدم أو إدخال بياناته.
- [ ] لم يتم نشر Firestore أو Cloud Functions.
- [ ] لم يتم ربط Google Play Developer API بحساب خدمة ذي صلاحيات صحيحة.
- [ ] لم يتم إنشاء منتجات اشتراك حقيقية أو Base Plans في Play Console.
- [ ] لا يزال \`PLAY_PACKAGE_NAME\` وSubscription ID قيمًا نموذجية؛ يجب إدخال القيم الحقيقية.
- [ ] لم يتم اختبار الشراء عبر License testers أو مسار اختبار داخلي.
- [ ] لم يتم إعداد RTDN في Play Console وPub/Sub.
- [ ] لم يتم تفعيل App Check.
- [ ] لم يتم نشر GitHub Pages أو أي استضافة HTTPS للعبة/صفحة الحذف/سياسة الخصوصية.
- [ ] لم يتم إدخال البريد واسم المطور وتاريخ السريان الحقيقيين في سياسة الخصوصية.
- [ ] لم يتم إعداد AppCreator24 لهذا المشروع أو توليد APK/AAB.
- [ ] لم يتم التأكد من وجود دعم Native Google Play Billing في AppCreator24؛ هذه هي نقطة القرار التقنية الأساسية الآن.
- [ ] لم يتم تشغيل اختبارات شاملة أو اختبار APK فعليًا.

## ترتيب العمل التالي — لا تتجاوزه

1. **فحص AppCreator24:** احسم دعم Google Play Billing Native/JavaScript bridge مع AppCreator24. لا تبدأ في بناء تدفق شراء غير قابل للعمل.
2. **استضافة اللعبة:** جهّز HTTPS لاستضافة ملف اللعبة وملفات Firebase، ثم اختبرها في المتصفح والهاتف.
3. **إنشاء/ربط تطبيق AppCreator24:** أضف رابط صفحة اللعبة كقسم \`url\` بدل لصق ملف HTML الكبير. احتفظ بأقسام التطبيق الموجودة إذا كان هناك تطبيق قائم.
4. **Firebase الحقيقي:** أدخل إعدادات Web App، وافتح Authentication Email/Password وFirestore، وانشر القواعد والوظائف بعد ربط الفوترة.
5. **Google Play:** أدخل Package ID والمنتجات الحقيقية والصلاحيات، ثم اختبر الاشتراك.
6. **الخصوصية والمتجر:** انشر صفحة الخصوصية والحذف، أكمل Data safety، واختبر النسخة قبل رفع AAB.

## قواعد للمساعد في أي محادثة جديدة

- ابدأ بفتح هذا الملف ثم افحص آخر نسخة من الفرع \`kingdom-expansion\`.
- لا تسأل المستخدم عن اسم المشروع أو المنصة: المنصة هي AppCreator24.
- لا تقل إن Firebase أو Billing تم تفعيله أو نشره؛ هما مجهزان برمجيًا فقط حتى تكتمل الحسابات والنشر والاختبارات.
- لا تُرسل رابط APK غير موجود ولا تدّعِ أن AppCreator24 بنى التطبيق.
- لا تغيّر الشكل الفني للعبة.
- لا تستخدم بيانات أو مفاتيح تجريبية على أنها حقيقية.
- إذا كانت AppCreator24 لا تدعم Native Play Billing، وضّح ذلك بصراحة وقدم مسارًا متوافقًا، ولا توهم المستخدم أن Kotlin bridge سيعمل داخل APK.
- أعطِ المستخدم خطوة عملية واحدة واضحة في كل مرة، مع الاستمرار في تسجيل التقدم هنا وفي GitHub.
