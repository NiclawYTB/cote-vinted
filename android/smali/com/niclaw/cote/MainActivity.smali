.class public Lcom/niclaw/cote/MainActivity;
.super Landroid/app/Activity;
.source "MainActivity.java"


# annotations
.annotation system Ldalvik/annotation/MemberClasses;
    value = {
        Lcom/niclaw/cote/MainActivity$Tab;,
        Lcom/niclaw/cote/MainActivity$Bridge;,
        Lcom/niclaw/cote/MainActivity$VintedBridge;
    }
.end annotation


# static fields
.field private static final QUIET_MS:J = 0x4b0L

.field private static final TIMEOUT_MS:J = 0x61a8L


# instance fields
.field private final main:Landroid/os/Handler;

.field private overlay:Landroid/widget/LinearLayout;

.field photoCb:Landroid/webkit/ValueCallback;

.field private root:Landroid/widget/FrameLayout;

.field private shown:Ljava/lang/String;

.field private final tabs:Ljava/util/Map;
    .annotation system Ldalvik/annotation/Signature;
        value = {
            "Ljava/util/Map<",
            "Ljava/lang/String;",
            "Lcom/niclaw/cote/MainActivity$Tab;",
            ">;"
        }
    .end annotation
.end field

.field private ui:Landroid/webkit/WebView;


# direct methods
.method public constructor <init>()V
    .locals 2

    .line 40
    invoke-direct {p0}, Landroid/app/Activity;-><init>()V

    .line 44
    new-instance v0, Landroid/os/Handler;

    invoke-static {}, Landroid/os/Looper;->getMainLooper()Landroid/os/Looper;

    move-result-object v1

    invoke-direct {v0, v1}, Landroid/os/Handler;-><init>(Landroid/os/Looper;)V

    iput-object v0, p0, Lcom/niclaw/cote/MainActivity;->main:Landroid/os/Handler;

    .line 45
    new-instance v0, Ljava/util/HashMap;

    invoke-direct {v0}, Ljava/util/HashMap;-><init>()V

    iput-object v0, p0, Lcom/niclaw/cote/MainActivity;->tabs:Ljava/util/Map;

    return-void
.end method

.method static synthetic access$100(Lcom/niclaw/cote/MainActivity;)Landroid/widget/FrameLayout;
    .locals 0

    .line 40
    iget-object p0, p0, Lcom/niclaw/cote/MainActivity;->root:Landroid/widget/FrameLayout;

    return-object p0
.end method

.method static synthetic access$200(Lcom/niclaw/cote/MainActivity;)Landroid/os/Handler;
    .locals 0

    .line 40
    iget-object p0, p0, Lcom/niclaw/cote/MainActivity;->main:Landroid/os/Handler;

    return-object p0
.end method

.method static synthetic access$300(Lcom/niclaw/cote/MainActivity;Ljava/lang/String;Lorg/json/JSONObject;)V
    .locals 0

    .line 40
    invoke-direct {p0, p1, p2}, Lcom/niclaw/cote/MainActivity;->reply(Ljava/lang/String;Lorg/json/JSONObject;)V

    return-void
.end method

.method static synthetic access$400(Lcom/niclaw/cote/MainActivity;Ljava/lang/String;)V
    .locals 0

    .line 40
    invoke-direct {p0, p1}, Lcom/niclaw/cote/MainActivity;->showTab(Ljava/lang/String;)V

    return-void
.end method

.method static synthetic access$500(Lcom/niclaw/cote/MainActivity;Ljava/lang/String;)Lcom/niclaw/cote/MainActivity$Tab;
    .locals 0

    .line 40
    invoke-direct {p0, p1}, Lcom/niclaw/cote/MainActivity;->tab(Ljava/lang/String;)Lcom/niclaw/cote/MainActivity$Tab;

    move-result-object p0

    return-object p0
.end method

.method private hideTab()V
    .locals 5

    .line 183
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity;->shown:Ljava/lang/String;

    if-nez v0, :cond_0

    return-void

    :cond_0
    const/4 v1, 0x0

    .line 185
    iput-object v1, p0, Lcom/niclaw/cote/MainActivity;->shown:Ljava/lang/String;

    .line 186
    iget-object v2, p0, Lcom/niclaw/cote/MainActivity;->overlay:Landroid/widget/LinearLayout;

    const/16 v3, 0x8

    invoke-virtual {v2, v3}, Landroid/widget/LinearLayout;->setVisibility(I)V

    .line 187
    iget-object v2, p0, Lcom/niclaw/cote/MainActivity;->ui:Landroid/webkit/WebView;

    invoke-virtual {v2}, Landroid/webkit/WebView;->bringToFront()V

    .line 188
    iget-object v2, p0, Lcom/niclaw/cote/MainActivity;->overlay:Landroid/widget/LinearLayout;

    invoke-virtual {v2}, Landroid/widget/LinearLayout;->bringToFront()V

    .line 189
    iget-object v2, p0, Lcom/niclaw/cote/MainActivity;->tabs:Ljava/util/Map;

    invoke-interface {v2, v0}, Ljava/util/Map;->get(Ljava/lang/Object;)Ljava/lang/Object;

    move-result-object v2

    check-cast v2, Lcom/niclaw/cote/MainActivity$Tab;

    if-eqz v2, :cond_1

    const/4 v3, 0x0

    iput-boolean v3, v2, Lcom/niclaw/cote/MainActivity$Tab;->vis:Z

    .line 190
    iget-object v2, v2, Lcom/niclaw/cote/MainActivity$Tab;->web:Landroid/webkit/WebView;

    invoke-virtual {v2}, Landroid/webkit/WebView;->getSettings()Landroid/webkit/WebSettings;

    move-result-object v2

    const/4 v3, 0x0

    invoke-virtual {v2, v3}, Landroid/webkit/WebSettings;->setLoadsImagesAutomatically(Z)V

    .line 191
    :cond_1
    iget-object v2, p0, Lcom/niclaw/cote/MainActivity;->ui:Landroid/webkit/WebView;

    new-instance v3, Ljava/lang/StringBuilder;

    const-string v4, "NativeShown("

    invoke-direct {v3, v4}, Ljava/lang/StringBuilder;-><init>(Ljava/lang/String;)V

    invoke-static {v0}, Lorg/json/JSONObject;->quote(Ljava/lang/String;)Ljava/lang/String;

    move-result-object v0

    invoke-virtual {v3, v0}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    move-result-object v0

    const-string v3, ")"

    invoke-virtual {v0, v3}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    move-result-object v0

    invoke-virtual {v0}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;

    move-result-object v0

    invoke-virtual {v2, v0, v1}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V

    return-void
.end method

.method static synthetic lambda$onCreate$0(Landroid/view/View;Landroid/view/WindowInsets;)Landroid/view/WindowInsets;
    .locals 3

    .line 203
    invoke-static {}, Landroid/view/WindowInsets$Type;->systemBars()I

    move-result v0

    invoke-static {}, Landroid/view/WindowInsets$Type;->ime()I

    move-result v1

    or-int/2addr v0, v1

    invoke-virtual {p1, v0}, Landroid/view/WindowInsets;->getInsets(I)Landroid/graphics/Insets;

    move-result-object p1

    .line 204
    iget v0, p1, Landroid/graphics/Insets;->left:I

    iget v1, p1, Landroid/graphics/Insets;->top:I

    iget v2, p1, Landroid/graphics/Insets;->right:I

    iget p1, p1, Landroid/graphics/Insets;->bottom:I

    invoke-virtual {p0, v0, v1, v2, p1}, Landroid/view/View;->setPadding(IIII)V

    .line 205
    sget-object p0, Landroid/view/WindowInsets;->CONSUMED:Landroid/view/WindowInsets;

    return-object p0
.end method

.method private reply(Ljava/lang/String;Lorg/json/JSONObject;)V
    .locals 3

    .line 168
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity;->ui:Landroid/webkit/WebView;

    new-instance v1, Ljava/lang/StringBuilder;

    const-string v2, "NativeCb("

    invoke-direct {v1, v2}, Ljava/lang/StringBuilder;-><init>(Ljava/lang/String;)V

    invoke-static {p1}, Lorg/json/JSONObject;->quote(Ljava/lang/String;)Ljava/lang/String;

    move-result-object p1

    invoke-virtual {v1, p1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    move-result-object p1

    const-string v1, ","

    invoke-virtual {p1, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    move-result-object p1

    invoke-virtual {p2}, Lorg/json/JSONObject;->toString()Ljava/lang/String;

    move-result-object p2

    invoke-static {p2}, Lorg/json/JSONObject;->quote(Ljava/lang/String;)Ljava/lang/String;

    move-result-object p2

    invoke-virtual {p1, p2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    move-result-object p1

    const-string p2, ")"

    invoke-virtual {p1, p2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    move-result-object p1

    invoke-virtual {p1}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;

    move-result-object p1

    const/4 p2, 0x0

    invoke-virtual {v0, p1, p2}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V

    return-void
.end method

.method private showTab(Ljava/lang/String;)V
    .locals 2

    .line 173
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity;->tabs:Ljava/util/Map;

    invoke-interface {v0, p1}, Ljava/util/Map;->get(Ljava/lang/Object;)Ljava/lang/Object;

    move-result-object v0

    check-cast v0, Lcom/niclaw/cote/MainActivity$Tab;

    if-nez v0, :cond_0

    return-void

    .line 175
    :cond_0
    iput-object p1, p0, Lcom/niclaw/cote/MainActivity;->shown:Ljava/lang/String;

    .line 176
    iget-object p1, v0, Lcom/niclaw/cote/MainActivity$Tab;->web:Landroid/webkit/WebView;

    invoke-virtual {p1}, Landroid/webkit/WebView;->getSettings()Landroid/webkit/WebSettings;

    move-result-object p1

    const/4 v1, 0x1

    invoke-virtual {p1, v1}, Landroid/webkit/WebSettings;->setLoadsImagesAutomatically(Z)V

    iput-boolean v1, v0, Lcom/niclaw/cote/MainActivity$Tab;->vis:Z

    .line 177
    iget-object p1, v0, Lcom/niclaw/cote/MainActivity$Tab;->web:Landroid/webkit/WebView;

    invoke-virtual {p1}, Landroid/webkit/WebView;->bringToFront()V

    .line 178
    iget-object p1, p0, Lcom/niclaw/cote/MainActivity;->overlay:Landroid/widget/LinearLayout;

    invoke-virtual {p1}, Landroid/widget/LinearLayout;->bringToFront()V

    .line 179
    iget-object p1, p0, Lcom/niclaw/cote/MainActivity;->overlay:Landroid/widget/LinearLayout;

    const/4 v0, 0x0

    invoke-virtual {p1, v0}, Landroid/widget/LinearLayout;->setVisibility(I)V

    return-void
.end method

.method private tab(Ljava/lang/String;)Lcom/niclaw/cote/MainActivity$Tab;
    .locals 2

    .line 162
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity;->tabs:Ljava/util/Map;

    invoke-interface {v0, p1}, Ljava/util/Map;->get(Ljava/lang/Object;)Ljava/lang/Object;

    move-result-object v0

    check-cast v0, Lcom/niclaw/cote/MainActivity$Tab;

    if-nez v0, :cond_0

    .line 163
    new-instance v0, Lcom/niclaw/cote/MainActivity$Tab;

    invoke-direct {v0, p0, p1}, Lcom/niclaw/cote/MainActivity$Tab;-><init>(Lcom/niclaw/cote/MainActivity;Ljava/lang/String;)V

    iget-object v1, p0, Lcom/niclaw/cote/MainActivity;->tabs:Ljava/util/Map;

    invoke-interface {v1, p1, v0}, Ljava/util/Map;->put(Ljava/lang/Object;Ljava/lang/Object;)Ljava/lang/Object;

    :cond_0
    return-object v0
.end method


# virtual methods
.method synthetic lambda$onCreate$1$com-niclaw-cote-MainActivity(Landroid/view/View;)V
    .locals 0

    .line 238
    invoke-direct {p0}, Lcom/niclaw/cote/MainActivity;->hideTab()V

    return-void
.end method

.method protected onActivityResult(IILandroid/content/Intent;)V
    .locals 5

    invoke-super {p0, p1, p2, p3}, Landroid/app/Activity;->onActivityResult(IILandroid/content/Intent;)V

    const/16 v0, 0x1092

    if-ne p1, v0, :cond_2

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity;->photoCb:Landroid/webkit/ValueCallback;

    if-eqz v0, :cond_2

    const/4 v1, 0x0

    const/4 v2, -0x1

    if-ne p2, v2, :cond_1

    if-eqz p3, :cond_1

    invoke-virtual {p3}, Landroid/content/Intent;->getClipData()Landroid/content/ClipData;

    move-result-object v2

    if-eqz v2, :cond_0

    invoke-virtual {v2}, Landroid/content/ClipData;->getItemCount()I

    move-result v3

    new-array v1, v3, [Landroid/net/Uri;

    const/4 v4, 0x0

    :goto_0
    if-ge v4, v3, :cond_1

    invoke-virtual {v2, v4}, Landroid/content/ClipData;->getItemAt(I)Landroid/content/ClipData$Item;

    move-result-object p1

    invoke-virtual {p1}, Landroid/content/ClipData$Item;->getUri()Landroid/net/Uri;

    move-result-object p1

    aput-object p1, v1, v4

    add-int/lit8 v4, v4, 0x1

    goto :goto_0

    :cond_0
    invoke-virtual {p3}, Landroid/content/Intent;->getData()Landroid/net/Uri;

    move-result-object v2

    if-eqz v2, :cond_1

    const/4 v3, 0x1

    new-array v1, v3, [Landroid/net/Uri;

    const/4 v3, 0x0

    aput-object v2, v1, v3

    :cond_1
    invoke-interface {v0, v1}, Landroid/webkit/ValueCallback;->onReceiveValue(Ljava/lang/Object;)V

    const/4 v0, 0x0

    iput-object v0, p0, Lcom/niclaw/cote/MainActivity;->photoCb:Landroid/webkit/ValueCallback;

    :cond_2
    return-void
.end method

.method public onBackPressed()V
    .locals 1

    .line 249
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity;->shown:Ljava/lang/String;

    if-eqz v0, :cond_0

    invoke-direct {p0}, Lcom/niclaw/cote/MainActivity;->hideTab()V

    return-void

    .line 250
    :cond_0
    invoke-super {p0}, Landroid/app/Activity;->onBackPressed()V

    return-void
.end method

.method protected onCreate(Landroid/os/Bundle;)V
    .locals 6

    .line 196
    invoke-super {p0, p1}, Landroid/app/Activity;->onCreate(Landroid/os/Bundle;)V

    const/4 p1, 0x1

    .line 197
    invoke-static {p1}, Landroid/webkit/WebView;->setWebContentsDebuggingEnabled(Z)V

    .line 198
    new-instance v0, Landroid/widget/FrameLayout;

    invoke-direct {v0, p0}, Landroid/widget/FrameLayout;-><init>(Landroid/content/Context;)V

    iput-object v0, p0, Lcom/niclaw/cote/MainActivity;->root:Landroid/widget/FrameLayout;

    .line 199
    const-string v1, "#0b1416"

    invoke-static {v1}, Landroid/graphics/Color;->parseColor(Ljava/lang/String;)I

    move-result v1

    invoke-virtual {v0, v1}, Landroid/widget/FrameLayout;->setBackgroundColor(I)V

    .line 201
    sget v0, Landroid/os/Build$VERSION;->SDK_INT:I

    const/16 v1, 0x1e

    if-lt v0, v1, :cond_0

    .line 202
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity;->root:Landroid/widget/FrameLayout;

    new-instance v1, Lcom/niclaw/cote/MainActivity$$ExternalSyntheticLambda0;

    invoke-direct {v1}, Lcom/niclaw/cote/MainActivity$$ExternalSyntheticLambda0;-><init>()V

    invoke-virtual {v0, v1}, Landroid/widget/FrameLayout;->setOnApplyWindowInsetsListener(Landroid/view/View$OnApplyWindowInsetsListener;)V

    .line 208
    :cond_0
    invoke-static {}, Landroid/webkit/CookieManager;->getInstance()Landroid/webkit/CookieManager;

    move-result-object v0

    invoke-virtual {v0, p1}, Landroid/webkit/CookieManager;->setAcceptCookie(Z)V

    .line 210
    new-instance v0, Landroid/webkit/WebView;

    invoke-direct {v0, p0}, Landroid/webkit/WebView;-><init>(Landroid/content/Context;)V

    iput-object v0, p0, Lcom/niclaw/cote/MainActivity;->ui:Landroid/webkit/WebView;

    .line 211
    invoke-virtual {v0}, Landroid/webkit/WebView;->getSettings()Landroid/webkit/WebSettings;

    move-result-object v0

    .line 212
    invoke-virtual {v0, p1}, Landroid/webkit/WebSettings;->setJavaScriptEnabled(Z)V

    .line 213
    invoke-virtual {v0, p1}, Landroid/webkit/WebSettings;->setDomStorageEnabled(Z)V

    .line 214
    iget-object p1, p0, Lcom/niclaw/cote/MainActivity;->ui:Landroid/webkit/WebView;

    new-instance v0, Lcom/niclaw/cote/MainActivity$Bridge;

    const/4 v1, 0x0

    invoke-direct {v0, p0, v1}, Lcom/niclaw/cote/MainActivity$Bridge;-><init>(Lcom/niclaw/cote/MainActivity;Lcom/niclaw/cote/MainActivity$1;)V

    const-string v1, "Native"

    invoke-virtual {p1, v0, v1}, Landroid/webkit/WebView;->addJavascriptInterface(Ljava/lang/Object;Ljava/lang/String;)V

    .line 216
    iget-object p1, p0, Lcom/niclaw/cote/MainActivity;->ui:Landroid/webkit/WebView;

    new-instance v0, Lcom/niclaw/cote/MainActivity$1;

    invoke-direct {v0, p0}, Lcom/niclaw/cote/MainActivity$1;-><init>(Lcom/niclaw/cote/MainActivity;)V

    invoke-virtual {p1, v0}, Landroid/webkit/WebView;->setWebViewClient(Landroid/webkit/WebViewClient;)V

    iget-object p1, p0, Lcom/niclaw/cote/MainActivity;->ui:Landroid/webkit/WebView;

    new-instance v0, Lcom/niclaw/cote/MainActivity$Picker;

    invoke-direct {v0, p0}, Lcom/niclaw/cote/MainActivity$Picker;-><init>(Lcom/niclaw/cote/MainActivity;)V

    invoke-virtual {p1, v0}, Landroid/webkit/WebView;->setWebChromeClient(Landroid/webkit/WebChromeClient;)V

    .line 224
    iget-object p1, p0, Lcom/niclaw/cote/MainActivity;->root:Landroid/widget/FrameLayout;

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity;->ui:Landroid/webkit/WebView;

    new-instance v1, Landroid/widget/FrameLayout$LayoutParams;

    const/4 v2, -0x1

    invoke-direct {v1, v2, v2}, Landroid/widget/FrameLayout$LayoutParams;-><init>(II)V

    invoke-virtual {p1, v0, v1}, Landroid/widget/FrameLayout;->addView(Landroid/view/View;Landroid/view/ViewGroup$LayoutParams;)V

    .line 227
    new-instance p1, Landroid/widget/LinearLayout;

    invoke-direct {p1, p0}, Landroid/widget/LinearLayout;-><init>(Landroid/content/Context;)V

    iput-object p1, p0, Lcom/niclaw/cote/MainActivity;->overlay:Landroid/widget/LinearLayout;

    const/4 v0, 0x0

    .line 228
    invoke-virtual {p1, v0}, Landroid/widget/LinearLayout;->setOrientation(I)V

    .line 229
    iget-object p1, p0, Lcom/niclaw/cote/MainActivity;->overlay:Landroid/widget/LinearLayout;

    const-string v1, "#122023"

    invoke-static {v1}, Landroid/graphics/Color;->parseColor(Ljava/lang/String;)I

    move-result v1

    invoke-virtual {p1, v1}, Landroid/widget/LinearLayout;->setBackgroundColor(I)V

    .line 230
    iget-object p1, p0, Lcom/niclaw/cote/MainActivity;->overlay:Landroid/widget/LinearLayout;

    const/16 v1, 0x10

    invoke-virtual {p1, v1}, Landroid/widget/LinearLayout;->setGravity(I)V

    .line 231
    iget-object p1, p0, Lcom/niclaw/cote/MainActivity;->overlay:Landroid/widget/LinearLayout;

    const/16 v3, 0x18

    invoke-virtual {p1, v3, v1, v3, v1}, Landroid/widget/LinearLayout;->setPadding(IIII)V

    .line 232
    new-instance p1, Landroid/widget/TextView;

    invoke-direct {p1, p0}, Landroid/widget/TextView;-><init>(Landroid/content/Context;)V

    .line 233
    const-string v1, "Passe la v\u00e9rification, puis \u00ab Termin\u00e9 \u00bb"

    invoke-virtual {p1, v1}, Landroid/widget/TextView;->setText(Ljava/lang/CharSequence;)V

    .line 234
    const-string v1, "#e8f6f4"

    invoke-static {v1}, Landroid/graphics/Color;->parseColor(Ljava/lang/String;)I

    move-result v1

    invoke-virtual {p1, v1}, Landroid/widget/TextView;->setTextColor(I)V

    .line 235
    iget-object v1, p0, Lcom/niclaw/cote/MainActivity;->overlay:Landroid/widget/LinearLayout;

    new-instance v3, Landroid/widget/LinearLayout$LayoutParams;

    const/high16 v4, 0x3f800000    # 1.0f

    const/4 v5, -0x2

    invoke-direct {v3, v0, v5, v4}, Landroid/widget/LinearLayout$LayoutParams;-><init>(IIF)V

    invoke-virtual {v1, p1, v3}, Landroid/widget/LinearLayout;->addView(Landroid/view/View;Landroid/view/ViewGroup$LayoutParams;)V

    .line 236
    new-instance p1, Landroid/widget/Button;

    invoke-direct {p1, p0}, Landroid/widget/Button;-><init>(Landroid/content/Context;)V

    .line 237
    const-string v0, "Termin\u00e9"

    invoke-virtual {p1, v0}, Landroid/widget/Button;->setText(Ljava/lang/CharSequence;)V

    .line 238
    new-instance v0, Lcom/niclaw/cote/MainActivity$$ExternalSyntheticLambda1;

    invoke-direct {v0, p0}, Lcom/niclaw/cote/MainActivity$$ExternalSyntheticLambda1;-><init>(Lcom/niclaw/cote/MainActivity;)V

    invoke-virtual {p1, v0}, Landroid/widget/Button;->setOnClickListener(Landroid/view/View$OnClickListener;)V

    .line 239
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity;->overlay:Landroid/widget/LinearLayout;

    invoke-virtual {v0, p1}, Landroid/widget/LinearLayout;->addView(Landroid/view/View;)V

    .line 240
    iget-object p1, p0, Lcom/niclaw/cote/MainActivity;->overlay:Landroid/widget/LinearLayout;

    const/16 v0, 0x8

    invoke-virtual {p1, v0}, Landroid/widget/LinearLayout;->setVisibility(I)V

    .line 241
    new-instance p1, Landroid/widget/FrameLayout$LayoutParams;

    const/16 v0, 0x50

    invoke-direct {p1, v2, v5, v0}, Landroid/widget/FrameLayout$LayoutParams;-><init>(III)V

    .line 242
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity;->root:Landroid/widget/FrameLayout;

    iget-object v1, p0, Lcom/niclaw/cote/MainActivity;->overlay:Landroid/widget/LinearLayout;

    invoke-virtual {v0, v1, p1}, Landroid/widget/FrameLayout;->addView(Landroid/view/View;Landroid/view/ViewGroup$LayoutParams;)V

    .line 244
    iget-object p1, p0, Lcom/niclaw/cote/MainActivity;->root:Landroid/widget/FrameLayout;

    invoke-virtual {p0, p1}, Lcom/niclaw/cote/MainActivity;->setContentView(Landroid/view/View;)V

    .line 245
    iget-object p1, p0, Lcom/niclaw/cote/MainActivity;->ui:Landroid/webkit/WebView;

    const-string v0, "file:///android_asset/index.html"

    invoke-virtual {p1, v0}, Landroid/webkit/WebView;->loadUrl(Ljava/lang/String;)V

    return-void
.end method

.method protected onPause()V
    .locals 1

    .line 254
    invoke-super {p0}, Landroid/app/Activity;->onPause()V

    .line 255
    invoke-static {}, Landroid/webkit/CookieManager;->getInstance()Landroid/webkit/CookieManager;

    move-result-object v0

    invoke-virtual {v0}, Landroid/webkit/CookieManager;->flush()V

    return-void
.end method

.method replyRaw(Ljava/lang/String;Ljava/lang/String;)V
    .locals 3

    invoke-static {p2}, Lorg/json/JSONObject;->quote(Ljava/lang/String;)Ljava/lang/String;

    move-result-object p2

    invoke-static {p1}, Lorg/json/JSONObject;->quote(Ljava/lang/String;)Ljava/lang/String;

    move-result-object p1

    invoke-virtual {p2}, Ljava/lang/String;->length()I

    move-result v0

    add-int/lit8 v0, v0, 0x40

    new-instance v1, Ljava/lang/StringBuilder;

    invoke-direct {v1, v0}, Ljava/lang/StringBuilder;-><init>(I)V

    const-string v2, "NativeCb("

    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    invoke-virtual {v1, p1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    const-string v2, ","

    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    invoke-virtual {v1, p2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    const-string v2, ")"

    invoke-virtual {v1, v2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    invoke-virtual {v1}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;

    move-result-object p1

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity;->ui:Landroid/webkit/WebView;

    const/4 p2, 0x0

    invoke-virtual {v0, p1, p2}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V

    return-void
.end method
