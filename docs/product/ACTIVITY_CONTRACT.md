# Finance City — قرارداد فعالیت‌ها و اتصال HTML به سایت

- نسخه سند: 1.0
- وضعیت: قرارداد هدف برای MVP؛ قبل از تغییر `public/fc-sdk.js` و PocketBase باید با API فعلی سازگار و سپس نسخه‌بندی شود.
- دامنه: درس‌های تعاملی، کاربرگ HTML، بازی/شبیه‌سازی، آزمون و فعالیت‌های آینده.

---

## 1. هدف

Finance City باید بتواند فعالیت‌های مستقل را بدون بازنویسی در Astro اجرا کند و خروجی استاندارد آن‌ها را به پروفایل، تاریخچه و «کارهای من» متصل کند.

اصل معماری:

- HTML فعالیت، مالک UI و منطق محلی خودش است؛
- Finance City SDK، ارتباط، ذخیره، اعتبارسنجی و ثبت خروجی را مدیریت می‌کند؛
- سایت، مالک حساب، پروفایل، تاریخچه، مسیر یادگیری و نمایش نتایج است؛
- PocketBase، در صورت فعال بودن، داده مجاز و حداقلی را نگهداری می‌کند؛
- فعالیت نباید مستقیماً با PocketBase یا APIهای داخلی سایت کار کند.

## 2. انواع Activity

مقادیر اولیه `type`:

- `worksheet` — کاربرگ محاسباتی/خودارزیابی؛
- `simulation` — شبیه‌سازی تصمیم؛
- `game` — بازی آموزشی؛
- `quiz` — آزمون دانشی؛
- `reflection` — بازتاب/نوشتار؛
- `checklist` — چک‌لیست؛
- `assessment` — ارزیابی ساختاریافته.

نوع فعالیت به تنهایی مشخص نمی‌کند چه چیزی اندازه‌گیری می‌شود. آن را در `measures` و `outputs` تعریف کنید.

## 3. شناسه و نسخه

- `activity_id` پایدار و lowercase با نقطه/خط تیره باشد؛ نمونه `resilience.behavior.review`.
- `version` عدد صحیح افزایشی است؛ تغییر معنای خروجی، مقیاس، فیلدها یا منطق نمره‌دهی نیازمند افزایش نسخه است.
- تغییر صرفاً ظاهری که قرارداد خروجی را عوض نمی‌کند می‌تواند نسخه patch/asset باشد، اما نسخه فعالیت باید قابل ردیابی بماند.
- شناسه نسخه قدیمی را برای محتوای جدید استفاده نکنید.
- هر session باید `activity_id`, `activity_version`, `schema_version` داشته باشد.

## 4. Manifest پیشنهادی

هر فعالیت یک فایل manifest (YAML یا JSON) کنار HTML دارد. نمونه:

```yaml
id: resilience.behavior.review
version: 1
schema_version: 1
type: worksheet
locale: fa
locales: [fa, en]
title:
  fa: مرور رفتار مالی من
  en: My Financial Behavior Review
entry: behavior-fa.html
standalone: true
printable: true
measures:
  - financial_behavior_awareness
  - reflection
inputs:
  - id: reflection_prompt_1
    kind: free_text
    sensitivity: personal
    storage: local_only
outputs:
  - id: selected_patterns
    kind: enum_list
    allowed_values: [present_bias, mental_accounting, avoidance, other]
    sensitivity: personal
    storage: local_only
  - id: action_created
    kind: action_draft
    sensitivity: personal
    storage: local_only
completion:
  rule: user_submitted
  required: true
creates_actions: true
```

این نمونه صرفاً قالب است. هر فعالیت فقط فیلدهای لازم خود را تعریف کند. داده آزاد و حساس نباید صرفاً به خاطر وجود در manifest به سرور فرستاده شود.

## 5. قرارداد خروجی استاندارد

خروجی نهایی فعالیت به شکل مفهومی زیر است:

```json
{
  "activity_id": "resilience.behavior.review",
  "activity_version": 1,
  "schema_version": 1,
  "session_id": "generated-session-id",
  "status": "completed",
  "started_at": "2026-12-10T00:00:00.000Z",
  "completed_at": "2026-12-10T00:12:00.000Z",
  "measures": [
    {
      "indicator_id": "financial_behavior_awareness",
      "value": "self_reported_patterns_selected",
      "value_type": "enum_list",
      "source": "worksheet",
      "sensitivity": "personal",
      "storage": "local_only"
    }
  ],
  "outputs": {
    "bands": {},
    "flags": {},
    "actions": [],
    "reflections": {}
  }
}
```

### وضعیت‌ها

- `started`
- `in_progress`
- `completed`
- `abandoned`
- `error`

`completed` باید بر اساس قاعده manifest یا اقدام صریح کاربر تعیین شود؛ صرف باز شدن صفحه کافی نیست.

## 6. سطح API مورد انتظار از `FC`

قرارداد آینده SDK (نام‌ها ممکن است در پیاده‌سازی با API موجود تطبیق داده شوند):

```js
FC.activity.start({ activityId, version, context });
FC.activity.saveDraft(localData);
FC.activity.complete({ outputs, measures, actions });
FC.activity.fail({ code });
FC.activity.getContext();
FC.activity.onResume(callback);

FC.action.create(actionDraft);
FC.track(eventName, allowlistedData);
FC.save(key, value); // local-only
FC.load(key);        // local-only
FC.band(value, edges, labels);
FC.result(kind, ref, safeSummary); // compatibility adapter only
```

قواعد:

- این API طرح هدف است؛ قبل از پیاده‌سازی باید `public/fc-sdk.js` موجود را بررسی و سازگاری عقب‌رو را حفظ کرد.
- `FC.save/load` فقط برای داده محلی و با محدودیت حجم/کلید استفاده شود.
- `FC.activity.complete` یک session جدید ثبت کند؛ نباید نتیجه اجرای قبلی را overwrite کند.
- `FC.result` فعلی برای سازگاری با نسخه‌های موجود حفظ شود، اما API اصلی فعالیت‌های جدید نباشد.
- API خطا را به فعالیت بازگرداند یا وضعیت محلی را نگه دارد؛ شکست شبکه نباید فعالیت را از کار بیندازد.

## 7. قرارداد ارتباط iframe با صفحه والد

مخزن فعلی از `postMessage` با پیام‌هایی دارای `{fc:1, id, type}` استفاده می‌کند و بازی‌ها در iframe با sandbox اجرا می‌شوند. قرارداد جدید باید همین الگو را نسخه‌بندی کند، نه اینکه یک bridge دوم بسازد.

### قواعد امنیتی

- برای ارتباط فقط `window.parent` مجاز باشد؛
- پیام‌های ورودی schema-validate شوند؛
- نوع پیام‌ها allowlist باشد؛
- محدودیت اندازه payload و نرخ پیام حفظ شود؛
- از `'*'` برای مقصد پیام فقط در صورت ضرورت opaque origin sandbox استفاده شود و پیام ورودی با source، شکل پیام و شناسه درخواست اعتبارسنجی شود؛
- `allow-same-origin` فقط برای بازی مورد اعتماد و با دلیل مشخص فعال شود؛
- فعالیت iframe به token، cookie یا API مستقیم دسترسی نداشته باشد؛
- پیام `complete` نباید امکان ارسال arbitrary object یا HTML به سرور ایجاد کند.

### پیام‌های پیشنهادی

| نوع | جهت | کاربرد |
|---|---|---|
| `activity:ready` | child → parent | اعلام آماده بودن |
| `activity:start` | child → parent | شروع session |
| `activity:track` | child → parent | رویداد allowlisted |
| `activity:save` | child → parent | ذخیره محلی |
| `activity:load` | child → parent | بازیابی محلی |
| `activity:complete` | child → parent | خروجی نهایی استاندارد |
| `activity:error` | child → parent | گزارش خطای قابل نمایش |
| `activity:context` | parent → child | locale، activity id، version، حالت نمایش |
| `activity:reply` | parent → child | پاسخ به درخواست async |

در migration، پیام‌های فعلی `{fc:1, type:'track'|'result'|'save'|'load'}` باید تا زمانی که همه بازی‌ها/کاربرگ‌ها منتقل نشده‌اند پشتیبانی شوند.

## 8. قرارداد worksheet مستقل

قواعد موجود در `docs/ai/MEASUREMENT.md` فعلی:

- فایل در `public/worksheets/<path>/<slug>-<fa|en>.html`؛
- `body[data-fc-ws]` برای شناسه کاربرگ؛
- `<script src="/fc-sdk.js" defer>` برای auto-init؛
- `data-fc` برای شناسه فیلد؛
- `data-fc-optional` برای فیلد اختیاری؛
- `data-fc-band` و `data-fc-labels` برای ارسال band به جای مقدار خام؛
- `data-fc-print` برای چاپ؛
- مقادیر فیلد در localStorage دستگاه نگهداری می‌شوند.

این قرارداد در نسخه جدید حفظ می‌شود تا فایل‌های موجود نشکنند. سپس قابلیت‌های زیر اضافه می‌شوند:

1. `activity_id` و `activity_version` صریح؛
2. session مستقل برای هر بار اجرا؛
3. ثبت خروجی استاندارد با allowlist؛
4. امکان ساخت Action Draft؛
5. ثبت زمان و وضعیت شروع/تکمیل؛
6. نمایش خطای ذخیره‌سازی بدون از دست دادن داده محلی.

### الگوی HTML پیشنهادی

```html
<body
  data-fc-activity="resilience.behavior.review"
  data-fc-version="1"
  data-fc-type="worksheet"
  data-fc-locale="fa"
>
  <script src="/fc-sdk.js" defer></script>
  <!-- worksheet UI -->
</body>
```

برای دوره گذار، `data-fc-ws` نیز پشتیبانی شود.

## 9. قرارداد بازی و شبیه‌سازی

- بازی می‌تواند مستقل و بدون backend اجرا شود؛
- نتیجه خام و state کامل بازی به صورت پیش‌فرض ارسال نشود؛
- خروجی خلاصه شامل band، flags، تصمیم‌های کلیدی مجاز و نتیجه آموزشی باشد؛
- امتیاز بازی به عنوان «وضعیت مالی» یا «مهارت واقعی» تفسیر نشود؛
- قابلیت restart نباید session قبلی را پاک کند؛
- هر بار اجرای مجدد session جدید باشد.

## 10. ساخت Action از فعالیت

فعالیت می‌تواند یک یا چند پیشنهاد اقدام بسازد. ساختار نمونه:

```json
{
  "action_id": "budget.weekly-review",
  "title_key": "actions.weekly_budget_review.title",
  "description_key": "actions.weekly_budget_review.description",
  "source": {
    "activity_id": "resilience.budgeting.plan",
    "activity_version": 1
  },
  "related_indicators": ["budget_review_done"],
  "cadence": "weekly",
  "status": "planned",
  "user_confirmation_required": true
}
```

قواعد:

- فعالیت فقط Action Draft پیشنهاد می‌کند؛ ایجاد نهایی با تأیید کاربر است؛
- عنوان/شرح پیش‌فرض می‌تواند از کلید ترجمه استفاده کند؛
- کاربر بتواند زمان، cadence و متن را تغییر دهد؛
- اقدام قابل توقف، لغو، حذف و ویرایش باشد؛
- داده حساس یا توصیه مالی شخصی در متن اقدام به صورت خودکار تولید نشود.

## 11. قرارداد ذخیره‌سازی و همگام‌سازی

### Local-first

- فعالیت بدون شبکه قابل استفاده باشد؛
- داده خام فرم/کاربرگ محلی بماند؛
- queue رویدادها محدود و قابل retry باشد؛
- شکست ارسال موجب از دست رفتن داده نشود؛
- پاک‌سازی داده محلی و خروجی گرفتن در UX تعریف شود.

### Server sync

- فقط داده allowlisted و موردنیاز sync شود؛
- هر session مستقل ذخیره شود؛
- idempotency key برای جلوگیری از ثبت تکراری در retry وجود داشته باشد؛
- API نسخه schema را بررسی کند؛
- خطاهای validation به شکل قابل فهم ثبت شوند؛
- احراز هویت اختیاری باقی بماند؛ فعالیت ناشناس نیز قابل استفاده باشد.

## 12. قرارداد API/Backend پیشنهادی

این endpointها هدف‌اند و نباید بدون بررسی migrationهای فعلی ساخته شوند:

- `POST /fc/activity-sessions` — شروع/ثبت session؛
- `PATCH /fc/activity-sessions/:id` — تغییر وضعیت یا تکمیل؛
- `GET /fc/me/activity-sessions` — تاریخچه کاربر؛
- `POST /fc/assessments` — ایجاد snapshot جدید؛
- `GET /fc/me/assessments` — دریافت snapshotها؛
- `POST /fc/goals` — ایجاد هدف/اقدام پس از تأیید کاربر؛
- `POST /fc/goals/:id/checkins` — ثبت پیگیری؛
- `GET /fc/me/goals` — اقدامات کاربر.

پیش از پیاده‌سازی، موارد زیر بررسی شود:

- آیا `fc_results` می‌تواند برای سازگاری حفظ شود؟ بله، مگر شواهد خلاف آن؛
- آیا collection جدید لازم است یا می‌توان ساختار فعلی را توسعه داد؟ با توجه به نیاز تاریخچه، sessionهای مستقل احتمالاً لازم‌اند؛
- rules و hooks باید دسترسی فقط به رکوردهای مالک را تضمین کنند؛
- endpointها نباید user id را از body معتبر فرض کنند؛ مالک از auth context یا aid معتبر استخراج شود؛
- anonymous linking باید collision، duplicate و ownership را مدیریت کند.

## 13. مدیریت نسخه و سازگاری

- schema خروجی نسخه مستقل از نسخه UI است؛
- سرور نسخه‌های پشتیبانی‌شده را مشخص کند؛
- نسخه قدیمی فعالیت قابل مشاهده و تکمیل باشد، اما تفسیر خروجی آن با schema خودش انجام شود؛
- migration داده‌های تاریخی، داده اصلی را overwrite نکند؛
- تغییر indicator mapping باید نسخه‌دار باشد؛
- حذف فعالیت از catalog نباید تاریخچه کاربر را حذف کند.

## 14. تست‌های پذیرش فعالیت

- [ ] فعالیت بدون اتصال اینترنت باز می‌شود؛
- [ ] داده خام روی دستگاه باقی می‌ماند؛
- [ ] باز کردن دوباره، draft را بازیابی می‌کند؛
- [ ] هر بار شروع، session جدید می‌سازد؛
- [ ] تکمیل دوباره، session قبلی را overwrite نمی‌کند؛
- [ ] خروجی فقط فیلدهای مجاز دارد؛
- [ ] خروجی با manifest و schema اعتبارسنجی می‌شود؛
- [ ] iframe پیام نامعتبر یا بیش از حد بزرگ را رد می‌کند؛
- [ ] خطای شبکه فعالیت را از کار نمی‌اندازد؛
- [ ] کاربر می‌تواند Action Draft را رد یا تأیید کند؛
- [ ] fa/en، RTL/LTR، موبایل و چاپ بررسی می‌شوند؛
- [ ] نسخه قبلی فعالیت همچنان قابل تفسیر است.

## 15. Migration از SDK فعلی

1. ابتدا API فعلی `FC.track`, `FC.result`, `FC.save/load`, `FC.band`, `FC.game` و bridge iframe را مستند و تست کنید.
2. API جدید را به شکل additive اضافه کنید؛ نام‌های قدیمی حذف نشوند.
3. یک worksheet موجود مانند `behavior-fa.html` را به قرارداد جدید منتقل کنید.
4. یک بازی موجود مانند `public/games/resilience/emergency-fund/` را منتقل کنید.
5. sessionهای جدید را در collection جدا ثبت کنید؛ `fc_results` برای آخرین نتیجه/سازگاری باقی بماند.
6. داشبورد را به API جدید متصل کنید.
7. پس از مهاجرت همه فعالیت‌ها و بررسی داده، درباره deprecated کردن API قدیمی تصمیم بگیرید.
