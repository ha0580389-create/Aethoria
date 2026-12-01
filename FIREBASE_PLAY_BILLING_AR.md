# إعداد Firebase واشتراكات Google Play للعبة Aethoria

> **مهم لمشروع AppCreator24:** هذا الدليل يشرح الخلفية البرمجية، لكنه لا يعني أن Google Play Billing أصبح يعمل داخل APK AppCreator24. ملف Kotlin الموجود في `android-integration/` يحتاج إلى تطبيق Android يسمح بإضافة مكتبة Billing وجسر JavaScript أصلي. توثيق AppCreator24 المتاح يشرح إنشاء أقسام وروابط HTML/URL ولا يذكر إنشاء مشروع Android Studio مخصص أو إضافة Native Billing. لذلك يجب تأكيد دعم Billing والجسر الأصلي مع AppCreator24 قبل اعتبار الاشتراكات قابلة للتشغيل. ملف اللعبة أكبر من حد HTML في أداة AppCreator24، لذا تُستضاف اللعبة على HTTPS وتُضاف كرابط URL بدل لصقها في قسم HTML.


هذه الملفات هي تجهيز برمجي أولي على فرع \`kingdom-expansion\`. لم يتم ربطها بمشروع Firebase فعلي أو نشر Cloud Functions بعد، لأن معرف مشروع Firebase ومعرف حزمة Android ومعرف الاشتراك الحقيقي لم تُقدَّم بعد.

## ما أصبح موجودًا في المشروع

- تسجيل حساب لاعب بالبريد وكلمة المرور عبر Firebase Authentication.
- حفظ واستعادة نسخة من الحملة الفردية في Firestore عبر Cloud Functions موثوقة.
- قواعد Firestore تمنع المتصفح من كتابة حالة Premium أو رموز الشراء مباشرة.
- شاشة داخل اللعبة للحساب والحفظ السحابي والاشتراكات.
- جسر Android مبدئي يستخدم Google Play Billing 9.1.0 لعرض عروض الاشتراك وبدء الشراء واستعادة الاشتراكات.
- تحقق الخادم من رمز Google Play بواسطة \`purchases.subscriptionsv2.get\` قبل منح Premium.
- إشعارات Google Play Real-time Developer Notifications (RTDN) لإعادة فحص تغييرات حالة الاشتراك.
- لا توجد مفاتيح خدمة أو مفاتيح خاصة داخل HTML أو ملفات هذا المستودع.

## 1. إنشاء مشروع Firebase

1. افتح [Firebase Console](https://console.firebase.google.com/) وأنشئ مشروعًا جديدًا.
2. أضف Web App للمشروع. لا تضع أي Service Account JSON أو مفتاح خاص في ملف الويب.
3. افتح Project settings ثم Your apps وانسخ إعدادات Firebase Web App.
4. استبدل القيم التجريبية في \`firebase-config.js\` بالقيم الحقيقية:
   - \`apiKey\`
   - \`authDomain\`
   - \`projectId\`
   - \`storageBucket\`
   - \`messagingSenderId\`
   - \`appId\`
5. من Authentication ثم Sign-in method فعّل Email/Password.
6. أنشئ Firestore Database في منطقة قريبة من اللاعبين. هذا المشروع يضبط Cloud Functions على \`europe-west1\`؛ يفضّل اختيار المنطقة نفسها لتقليل زمن الاتصال.
7. فعّل App Check قبل إطلاق النسخة الإنتاجية، مع اختيار موفر يتناسب مع تغليف Android/مصدر اللعبة. لا تعتبر إعداد Firebase Web وحده حماية كافية ضد إساءة استخدام الواجهات.

**معلومة تكلفة مهمة:** نشر Cloud Functions يتطلب ربط مشروع Firebase بخطة Blaze (الدفع حسب الاستخدام)، حتى لو بقي الاستهلاك داخل بعض الحصص المجانية. اضبط Budget alerts قبل الإطلاق وراقب الاستخدام؛ التنبيه المالي ليس حد إنفاق يوقف الخدمة تلقائيًا.

## 2. إعداد معرّف التطبيق ومنتج الاشتراك

في Google Play Console افتح تطبيق اللعبة ثم Monetize with Play / Subscriptions:

1. أنشئ Subscription ID. القيمة \`aethoria_premium\` في الملفات الحالية مجرد اسم تجريبي؛ استخدم معرّفك الحقيقي أو غيّر الملفين ليتطابقا معه.
2. أنشئ Base Plan شهريًا أو سنويًا تحت منتج الاشتراك. يمكن وضع أكثر من Base Plan تحت نفس Subscription ID.
3. فعّل Base Plan وحدد البلدان والسعر والتوفر.
4. ارفع نسخة Android إلى مسار اختبار داخلي على الأقل، وأضف حسابات المختبرين. منتجات الاشتراك يجب أن تكون منشورة/متاحة للمختبرين على المسار حتى يستطيع Play Billing استرجاع تفاصيل المنتج.
5. لا تضع سعرًا ثابتًا في HTML. جسر Android يسترجع السعر المحلي والمدة من Google Play، حتى يرى اللاعب السعر الصحيح لبلده.

افتح \`functions/.env.example\` وانسخه إلى ملف محلي اسمه \`functions/.env\` ثم استبدل:

- \`PLAY_PACKAGE_NAME\`: معرّف حزمة Android الحقيقي مثل \`com.company.game\`، وليس اسم اللعبة الظاهر في المتجر.
- \`PLAY_SUBSCRIPTION_PRODUCT_IDS\`: معرّفات الاشتراكات الحقيقية مفصولة بفواصل إذا كان لديك أكثر من منتج.

ملف \`.env\` مستثنى من Git ولا ترفعه إلى المستودع.

## 3. ربط Google Play Developer API بالسيرفر

التحقق من الشراء يعمل من Cloud Functions وليس من JavaScript في الهاتف:

1. اربط مشروع Google Cloud الخاص بـ Firebase مع Play Console من صفحة API access.
2. فعّل Google Play Android Developer API في Google Cloud.
3. استخدم هوية الخدمة التي تشغّل Cloud Functions (Runtime service account) ولا تضع ملف مفتاح Service Account في Git.
4. أضف حساب الخدمة إلى Play Console مع صلاحيات الوصول اللازمة لقراءة الاشتراكات والطلبات/البيانات المالية. يجب أن يستطيع الحساب تنفيذ استدعاءات Google Play Developer API على التطبيق الصحيح.
5. لا تمنح المتصفح أو الهاتف صلاحيات Developer API. الخادم وحده يستخدم هوية الخدمة.

عند الشراء، Android يرسل رمز الشراء إلى Firebase، ثم يستعلم الخادم Google Play مباشرة. لا تُفعّل Premium اعتمادًا على رسالة نجاح من الهاتف فقط. حالة الدفع المعلّق لا تمنح Premium حتى تؤكد Google أن الاشتراك مدفوع وفعال.

## 4. تشغيل Firebase CLI والنشر

من جهاز عليه Node.js 22 أو أحدث وFirebase CLI:

\`\`\`bash
npm install -g firebase-tools
firebase login
firebase use --add
\`\`\`

اختر مشروع Firebase الذي أنشأته. ثم:

\`\`\`bash
cd functions
npm install
npm run lint
cd ..
firebase deploy --only firestore:rules,firestore:indexes,functions
\`\`\`

إذا أظهر النشر طلب تهيئة Billing أو APIs، أكمل خطوات Google Cloud المطلوبة. لا يمكن تنفيذ النشر من هذا المستودع وحده دون تسجيل الدخول إلى مشروعك واختيار مشروع Firebase.

## 5. تفعيل إشعارات تغيّر الاشتراك (RTDN)

أنشئ Pub/Sub topic بالاسم:

\`play-subscription-events\`

ثم:

1. امنح حساب Google Play notifications التالي دور Pub/Sub Publisher على الـ topic:
   \`google-play-developer-notifications@system.gserviceaccount.com\`
2. في Play Console افتح Monetization setup ثم Real-time developer notifications.
3. ضع اسم الموضوع الكامل بالشكل:
   \`projects/PROJECT_ID/topics/play-subscription-events\`
4. فعّل إشعارات الاشتراكات واحفظ الإعداد.
5. أرسل Test notification وتحقق من سجلات Cloud Functions.

الإشعار لا يُستخدم وحده لمنح Premium أو إلغائه؛ الوظيفة تعيد الاستعلام عن حالة الاشتراك من Google Play، ثم تحدّث صلاحية الحساب.

## 6. دمج جسر الشراء في تطبيق Android

المستودع الحالي لا يحتوي على مشروع Android Studio أو ملف Gradle أو MainActivity. لذلك ملف Kotlin الموجود هنا هو جسر جاهز للدمج، لكنه لا يُشغّل وحده داخل صفحة HTML.

أضف اعتماد Billing إلى \`app/build.gradle\`:

\`\`\`gradle
dependencies {
    implementation "com.android.billingclient:billing:9.1.0"
}
\`\`\`

انسخ \`android-integration/AethoriaPlayBillingBridge.kt\` إلى مجلد Kotlin داخل تطبيق Android، وأضف سطر \`package\` الصحيح في أعلى الملف ليتطابق مع الحزمة في مشروعك.

في Activity التي تحتوي على WebView:

\`\`\`kotlin
private lateinit var playBillingBridge: AethoriaPlayBillingBridge

// بعد إنشاء WebView وقبل تحميل صفحة اللعبة:
playBillingBridge = AethoriaPlayBillingBridge(this, webView)
webView.settings.javaScriptEnabled = true
webView.addJavascriptInterface(playBillingBridge, "AethoriaPlayBilling")

// عند إغلاق Activity:
override fun onDestroy() {
    if (::playBillingBridge.isInitialized) playBillingBridge.release()
    super.onDestroy()
}
\`\`\`

مهم:
- اسم الواجهة يجب أن يكون \`AethoriaPlayBilling\` بالضبط.
- حمّل اللعبة من مصدر HTTPS موثوق خاص بك فقط، ولا تسمح لصفحات خارجية أو إعلانات أو إطارات غير موثوقة باستخدام جسر JavaScript هذا.
- إذا كان التطبيق مبنيًا بأداة WebView مثل AppCreator24، يجب أن تدعم الأداة إضافة مكتبة Billing وجسر Kotlin مخصص. إذا لم تدعم ذلك فلن تعمل مشتريات Google Play من مجرد لصق HTML.
- جسر Billing لا يضع الأسعار بنفسه، بل يعرض تفاصيل المنتج والعروض التي ترجعها Google Play.

## 7. كيف يتم منح Premium؟

1. يسجل اللاعب الدخول إلى حساب Aethoria.
2. يضغط الاشتراك داخل اللعبة.
3. تظهر نافذة الدفع الرسمية من Google Play.
4. يرسل جسر Android رمز الشراء ومعرّف المنتج إلى صفحة اللعبة.
5. ترسل صفحة اللعبة الرمز إلى Cloud Function باسم \`verifyPlaySubscription\`.
6. يستعلم الخادم Google Play ويتأكد من المنتج والحساب والحالة وتاريخ الانتهاء.
7. عند التحقق فقط، يخزن الخادم استحقاق Premium.
8. عند فتح اللعبة لاحقًا، تقرأ \`getPremiumAccess\` حالة الاشتراك. كما تعيد RTDN فحص التجديد والإلغاء والانتهاء.

**لا تضف العملات المدفوعة أو رصيد اللاعب إلى بيانات الحفظ السحابي الحالية.** هذه الحملة لعبة فردية، والحفظ السحابي نسخة احتياطية فقط. إذا أردت بيع جواهر أو موارد أو عناصر مدفوعة لاحقًا، يجب تصميم سجل معاملات ودفتر أرصدة server-authoritative منفصل مع منع إعادة استخدام رموز الشراء.

## 8. اختبار ما قبل النشر

- أنشئ حسابًا جديدًا وسجّل الدخول والخروج.
- احفظ حملة ثم استعدها على جهاز آخر بالحساب نفسه.
- اختبر شراء الاشتراك بحساب License tester في مسار اختبار Google Play.
- اختبر حالة Pending وتأكد أن Premium لا يُفتح خلالها.
- اختبر إلغاء التجديد مع بقاء الاشتراك فعالًا حتى تاريخ الانتهاء.
- اختبر انتهاء الاشتراك وفقدان Premium بعد انتهاء الصلاحية.
- اختبر استعادة الشراء بعد حذف التطبيق وإعادة تثبيته.
- راقب Cloud Function logs وFirestore usage وتأكد أن العميل لا يستطيع كتابة وثيقة Premium أو رموز الشراء مباشرة.

## الحالة الحالية

- [x] ملفات Firebase الأساسية وقواعد Firestore.
- [x] وظائف حفظ واستعادة الحملة السحابية.
- [x] وظيفة التحقق من اشتراك Google Play على الخادم.
- [x] وظيفة RTDN لإعادة فحص تغييرات حالة الاشتراك.
- [x] حذف حساب Firebase وبيانات الحفظ والاستحقاق المرتبطة به.
- [x] صفحة ويب خارجية لطلب حذف الحساب: `account-deletion.html`.
- [x] شاشة الحساب والحفظ السحابي والاشتراك داخل اللعبة.
- [x] جسر Kotlin أولي لـ Google Play Billing.
- [ ] إدخال Firebase project config الحقيقي.
- [ ] إدخال Android application ID وSubscription ID الحقيقيين.
- [ ] إنشاء وربط مشروع Android الأصلي ودمج جسر Kotlin.
- [ ] منح Cloud Functions service account صلاحيات Play Developer API.
- [ ] نشر Firestore وCloud Functions وتوصيل Pub/Sub RTDN.
- [ ] اختبار حقيقي عبر مسار Google Play قبل أي إطلاق إنتاجي.

## 9. نشر صفحة حذف الحساب المطلوبة في Google Play

لأن اللعبة تسمح بإنشاء حساب، يجب أن يكون طلب حذف الحساب واضحًا داخل اللعبة ومن خلال مورد ويب خارجي، ويجب حذف البيانات المرتبطة بالحساب عند اكتمال الطلب.

الملف `account-deletion.html` ينفذ تسجيل الدخول ثم يستدعي Cloud Function لحذف حساب Firebase والحفظ السحابي واستحقاق Premium وارتباط رمز الشراء. حتى يصبح رابطًا عامًا صالحًا:

1. فعّل GitHub Pages للمستودع من Settings ثم Pages، واجعل النشر من الفرع `kingdom-expansion` ومجلد الجذر (root).
2. تأكد من أن صفحتي `account-deletion.html` و`privacy-policy.html` تفتحان عبر HTTPS دون تسجيل دخول إلى GitHub.
3. استبدل `[REPLACE_WITH_SUPPORT_EMAIL]` واسم المطور وتاريخ السريان في `privacy-policy.html` قبل نشر السياسة.
4. أضف نطاق GitHub Pages إلى Authorized domains في Firebase Authentication.
5. اختبر تسجيل الدخول وحذف حساب تجريبي من الصفحة ومن داخل التطبيق.
6. ضع رابط الصفحة العامة في حقل Account deletion URL داخل Play Console، ورابط سياسة الخصوصية في حقل Privacy policy.

رابط GitHub Pages المتوقع بعد تفعيل Pages هو `https://ha0580389-create.github.io/Aethoria/account-deletion.html`، لكنه لن يعمل حتى تفعيل GitHub Pages والتحقق منه.

حذف الحساب لا يلغي اتفاق الدفع في Google Play تلقائيًا. توفر اللعبة رابط إدارة الاشتراكات، ويجب توضيح ذلك للمستخدم قبل حذف الحساب.

## 10. سياسة الخصوصية ونموذج أمان البيانات

أضفت مسودة `privacy-policy.html` تصف البيانات التي يستخدمها الربط الحالي: بريد الحساب، معرف Firebase، بيانات الحفظ السحابي، رمز شراء Google Play وحالة الاشتراك. قبل الإطلاق:

- استبدل اسم المطور والبريد الإلكتروني وتاريخ السريان.
- راجع أي مكتبات أو SDK إضافية يضيفها غلاف Android؛ فهي قد تجمع بيانات غير مذكورة في هذه المسودة.
- انشر السياسة على عنوان HTTPS عام وثابت، وأدخل الرابط في Play Console.
- أكمل Data safety form بما يتفق مع التطبيق الفعلي وسياسة الخصوصية، وأجب عن أسئلة حذف الحساب.
- فعّل Firebase App Check بعد تهيئته واختباره للمنصة التي ستنشر عليها.

المسودة ليست رأيًا قانونيًا أو نموذجًا نهائيًا؛ يجب أن تطابق ممارسات التطبيق الفعلية قبل إرسالها للمراجعة.

لا تعتبر الاشتراكات أو الحفظ السحابي مفعّلين إنتاجيًا حتى تكتمل الخطوات غير المنجزة أعلاه.
