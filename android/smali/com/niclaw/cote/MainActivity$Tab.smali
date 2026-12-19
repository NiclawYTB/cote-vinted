.class final Lcom/niclaw/cote/MainActivity$Tab;
.super Ljava/lang/Object;
.source "MainActivity.java"


# annotations
.annotation system Ldalvik/annotation/EnclosingClass;
    value = Lcom/niclaw/cote/MainActivity;
.end annotation

.annotation system Ldalvik/annotation/InnerClass;
    accessFlags = 0x12
    name = "Tab"
.end annotation


# instance fields
.field gen:I

.field pendingId:Ljava/lang/String;

.field final queue:Ljava/util/List;
    .annotation system Ldalvik/annotation/Signature;
        value = {
            "Ljava/util/List<",
            "Ljava/lang/Runnable;",
            ">;"
        }
    .end annotation
.end field

.field quiet:Ljava/lang/Runnable;

.field ready:Z

.field final src:Ljava/lang/String;

.field final synthetic this$0:Lcom/niclaw/cote/MainActivity;

.field timeout:Ljava/lang/Runnable;

.field volatile vis:Z

.field final web:Landroid/webkit/WebView;


# direct methods
.method constructor <init>(Lcom/niclaw/cote/MainActivity;Ljava/lang/String;)V
    .locals 4

    .line 61
    iput-object p1, p0, Lcom/niclaw/cote/MainActivity$Tab;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    .line 58
    new-instance v0, Ljava/util/ArrayList;

    invoke-direct {v0}, Ljava/util/ArrayList;-><init>()V

    iput-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->queue:Ljava/util/List;

    .line 62
    iput-object p2, p0, Lcom/niclaw/cote/MainActivity$Tab;->src:Ljava/lang/String;

    .line 63
    new-instance v0, Landroid/webkit/WebView;

    invoke-direct {v0, p1}, Landroid/webkit/WebView;-><init>(Landroid/content/Context;)V

    iput-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->web:Landroid/webkit/WebView;

    .line 64
    invoke-virtual {v0}, Landroid/webkit/WebView;->getSettings()Landroid/webkit/WebSettings;

    move-result-object v1

    const/4 v2, 0x1

    .line 65
    invoke-virtual {v1, v2}, Landroid/webkit/WebSettings;->setJavaScriptEnabled(Z)V

    .line 66
    invoke-virtual {v1, v2}, Landroid/webkit/WebSettings;->setDomStorageEnabled(Z)V

    const/4 v3, 0x0

    .line 67
    invoke-virtual {v1, v3}, Landroid/webkit/WebSettings;->setLoadsImagesAutomatically(Z)V

    .line 68
    invoke-static {}, Landroid/webkit/CookieManager;->getInstance()Landroid/webkit/CookieManager;

    move-result-object v1

    invoke-virtual {v1, v0, v2}, Landroid/webkit/CookieManager;->setAcceptThirdPartyCookies(Landroid/webkit/WebView;Z)V

    .line 69
    const-string v1, "vinted"

    invoke-virtual {v1, p2}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z

    move-result p2

    if-eqz p2, :cond_0

    new-instance p2, Lcom/niclaw/cote/MainActivity$VintedBridge;

    const/4 v1, 0x0

    invoke-direct {p2, p1, v1}, Lcom/niclaw/cote/MainActivity$VintedBridge;-><init>(Lcom/niclaw/cote/MainActivity;Lcom/niclaw/cote/MainActivity$1;)V

    const-string v1, "VNative"

    invoke-virtual {v0, p2, v1}, Landroid/webkit/WebView;->addJavascriptInterface(Ljava/lang/Object;Ljava/lang/String;)V

    .line 70
    :cond_0
    new-instance p2, Lcom/niclaw/cote/MainActivity$Tab$1;

    invoke-direct {p2, p0, p1}, Lcom/niclaw/cote/MainActivity$Tab$1;-><init>(Lcom/niclaw/cote/MainActivity$Tab;Lcom/niclaw/cote/MainActivity;)V

    invoke-virtual {v0, p2}, Landroid/webkit/WebView;->setWebViewClient(Landroid/webkit/WebViewClient;)V

    .line 75
    new-instance p2, Landroid/webkit/WebChromeClient;

    invoke-direct {p2}, Landroid/webkit/WebChromeClient;-><init>()V

    invoke-virtual {v0, p2}, Landroid/webkit/WebView;->setWebChromeClient(Landroid/webkit/WebChromeClient;)V

    .line 77
    invoke-static {p1}, Lcom/niclaw/cote/MainActivity;->access$100(Lcom/niclaw/cote/MainActivity;)Landroid/widget/FrameLayout;

    move-result-object p1

    new-instance p2, Landroid/widget/FrameLayout$LayoutParams;

    const/4 v1, -0x1

    invoke-direct {p2, v1, v1}, Landroid/widget/FrameLayout$LayoutParams;-><init>(II)V

    invoke-virtual {p1, v0, v3, p2}, Landroid/widget/FrameLayout;->addView(Landroid/view/View;ILandroid/view/ViewGroup$LayoutParams;)V

    return-void
.end method


# virtual methods
.method cancelTimers()V
    .locals 2

    .line 119
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->quiet:Ljava/lang/Runnable;

    if-eqz v0, :cond_0

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0}, Lcom/niclaw/cote/MainActivity;->access$200(Lcom/niclaw/cote/MainActivity;)Landroid/os/Handler;

    move-result-object v0

    iget-object v1, p0, Lcom/niclaw/cote/MainActivity$Tab;->quiet:Ljava/lang/Runnable;

    invoke-virtual {v0, v1}, Landroid/os/Handler;->removeCallbacks(Ljava/lang/Runnable;)V

    .line 120
    :cond_0
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->timeout:Ljava/lang/Runnable;

    if-eqz v0, :cond_1

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0}, Lcom/niclaw/cote/MainActivity;->access$200(Lcom/niclaw/cote/MainActivity;)Landroid/os/Handler;

    move-result-object v0

    iget-object v1, p0, Lcom/niclaw/cote/MainActivity$Tab;->timeout:Ljava/lang/Runnable;

    invoke-virtual {v0, v1}, Landroid/os/Handler;->removeCallbacks(Ljava/lang/Runnable;)V

    :cond_1
    const/4 v0, 0x0

    .line 121
    iput-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->timeout:Ljava/lang/Runnable;

    iput-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->quiet:Ljava/lang/Runnable;

    return-void
.end method

.method extract()V
    .locals 3

    .line 105
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->pendingId:Ljava/lang/String;

    if-nez v0, :cond_0

    return-void

    :cond_0
    const/4 v1, 0x0

    .line 107
    iput-object v1, p0, Lcom/niclaw/cote/MainActivity$Tab;->pendingId:Ljava/lang/String;

    .line 108
    invoke-virtual {p0}, Lcom/niclaw/cote/MainActivity$Tab;->cancelTimers()V

    .line 109
    iget-object v1, p0, Lcom/niclaw/cote/MainActivity$Tab;->web:Landroid/webkit/WebView;

    new-instance v2, Lcom/niclaw/cote/MainActivity$Tab$$ExternalSyntheticLambda1;

    invoke-direct {v2, p0, v0}, Lcom/niclaw/cote/MainActivity$Tab$$ExternalSyntheticLambda1;-><init>(Lcom/niclaw/cote/MainActivity$Tab;Ljava/lang/String;)V

    const-string v0, "document.documentElement.outerHTML"

    invoke-virtual {v1, v0, v2}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V

    return-void
.end method

.method synthetic lambda$extract$2$com-niclaw-cote-MainActivity$Tab(Ljava/lang/String;Ljava/lang/String;)V
    .locals 3

    .line 110
    if-eqz p2, :cond_0

    const-string v0, "\""

    invoke-virtual {p2, v0}, Ljava/lang/String;->startsWith(Ljava/lang/String;)Z

    move-result v0

    if-nez v0, :cond_1

    :cond_0
    const-string p2, "\"\""

    :cond_1
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->web:Landroid/webkit/WebView;

    invoke-virtual {v0}, Landroid/webkit/WebView;->getUrl()Ljava/lang/String;

    move-result-object v0

    invoke-static {v0}, Lorg/json/JSONObject;->quote(Ljava/lang/String;)Ljava/lang/String;

    move-result-object v0

    invoke-virtual {p2}, Ljava/lang/String;->length()I

    move-result v1

    invoke-virtual {v0}, Ljava/lang/String;->length()I

    move-result v2

    add-int/2addr v1, v2

    add-int/lit8 v1, v1, 0x20

    new-instance v2, Ljava/lang/StringBuilder;

    invoke-direct {v2, v1}, Ljava/lang/StringBuilder;-><init>(I)V

    const-string v1, "{\"status\":200,\"url\":"

    invoke-virtual {v2, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    invoke-virtual {v2, v0}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    const-string v1, ",\"html\":"

    invoke-virtual {v2, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    invoke-virtual {v2, p2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    const-string v1, "}"

    invoke-virtual {v2, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    invoke-virtual {v2}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;

    move-result-object v1

    .line 114
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-virtual {v0, p1, v1}, Lcom/niclaw/cote/MainActivity;->replyRaw(Ljava/lang/String;Ljava/lang/String;)V

    return-void
.end method

.method synthetic lambda$load$0$com-niclaw-cote-MainActivity$Tab()V
    .locals 0

    .line 83
    invoke-virtual {p0}, Lcom/niclaw/cote/MainActivity$Tab;->extract()V

    return-void
.end method

.method synthetic lambda$onLoaded$1$com-niclaw-cote-MainActivity$Tab()V
    .locals 2

    .line 91
    iget-boolean v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->ready:Z

    if-eqz v0, :cond_0

    return-void

    :cond_0
    const/4 v0, 0x1

    .line 92
    iput-boolean v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->ready:Z

    .line 93
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->queue:Ljava/util/List;

    invoke-interface {v0}, Ljava/util/List;->iterator()Ljava/util/Iterator;

    move-result-object v0

    :goto_0
    invoke-interface {v0}, Ljava/util/Iterator;->hasNext()Z

    move-result v1

    if-eqz v1, :cond_1

    invoke-interface {v0}, Ljava/util/Iterator;->next()Ljava/lang/Object;

    move-result-object v1

    check-cast v1, Ljava/lang/Runnable;

    invoke-interface {v1}, Ljava/lang/Runnable;->run()V

    goto :goto_0

    .line 94
    :cond_1
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->queue:Ljava/util/List;

    invoke-interface {v0}, Ljava/util/List;->clear()V

    return-void
.end method

.method load(Ljava/lang/String;Ljava/lang/String;)V
    .locals 4

    .line 81
    iput-object p1, p0, Lcom/niclaw/cote/MainActivity$Tab;->pendingId:Ljava/lang/String;

    .line 82
    invoke-virtual {p0}, Lcom/niclaw/cote/MainActivity$Tab;->cancelTimers()V

    iget p1, p0, Lcom/niclaw/cote/MainActivity$Tab;->gen:I

    add-int/lit8 p1, p1, 0x1

    iput p1, p0, Lcom/niclaw/cote/MainActivity$Tab;->gen:I

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->web:Landroid/webkit/WebView;

    invoke-virtual {v0}, Landroid/webkit/WebView;->getUrl()Ljava/lang/String;

    move-result-object v1

    if-eqz v1, :cond_0

    const-string v1, "window.__coteOld=1"

    const/4 v2, 0x0

    invoke-virtual {v0, v1, v2}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V

    .line 83
    :cond_0
    new-instance v0, Lcom/niclaw/cote/MainActivity$Tab$$ExternalSyntheticLambda0;

    invoke-direct {v0, p0}, Lcom/niclaw/cote/MainActivity$Tab$$ExternalSyntheticLambda0;-><init>(Lcom/niclaw/cote/MainActivity$Tab;)V

    iput-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->timeout:Ljava/lang/Runnable;

    .line 84
    iget-object v1, p0, Lcom/niclaw/cote/MainActivity$Tab;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v1}, Lcom/niclaw/cote/MainActivity;->access$200(Lcom/niclaw/cote/MainActivity;)Landroid/os/Handler;

    move-result-object v1

    const-wide/16 v2, 0x61a8

    invoke-virtual {v1, v0, v2, v3}, Landroid/os/Handler;->postDelayed(Ljava/lang/Runnable;J)Z

    .line 85
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->web:Landroid/webkit/WebView;

    invoke-virtual {v0, p2}, Landroid/webkit/WebView;->loadUrl(Ljava/lang/String;)V

    new-instance v0, Lcom/niclaw/cote/MainActivity$Tab$Poll;

    invoke-direct {v0, p0, p1}, Lcom/niclaw/cote/MainActivity$Tab$Poll;-><init>(Lcom/niclaw/cote/MainActivity$Tab;I)V

    const-wide/16 v2, 0xfa

    invoke-virtual {v1, v0, v2, v3}, Landroid/os/Handler;->postDelayed(Ljava/lang/Runnable;J)Z

    return-void
.end method

.method onLoaded()V
    .locals 4

    .line 89
    const-string v0, "vinted"

    iget-object v1, p0, Lcom/niclaw/cote/MainActivity$Tab;->src:Ljava/lang/String;

    invoke-virtual {v0, v1}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z

    move-result v0

    if-eqz v0, :cond_0

    .line 90
    iget-boolean v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->ready:Z

    if-nez v0, :cond_1

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0}, Lcom/niclaw/cote/MainActivity;->access$200(Lcom/niclaw/cote/MainActivity;)Landroid/os/Handler;

    move-result-object v0

    new-instance v1, Lcom/niclaw/cote/MainActivity$Tab$$ExternalSyntheticLambda2;

    invoke-direct {v1, p0}, Lcom/niclaw/cote/MainActivity$Tab$$ExternalSyntheticLambda2;-><init>(Lcom/niclaw/cote/MainActivity$Tab;)V

    const-wide/16 v2, 0x3e8

    invoke-virtual {v0, v1, v2, v3}, Landroid/os/Handler;->postDelayed(Ljava/lang/Runnable;J)Z

    return-void

    .line 98
    :cond_0
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->pendingId:Ljava/lang/String;

    if-nez v0, :cond_2

    :cond_1
    return-void

    .line 99
    :cond_2
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->quiet:Ljava/lang/Runnable;

    if-eqz v0, :cond_3

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0}, Lcom/niclaw/cote/MainActivity;->access$200(Lcom/niclaw/cote/MainActivity;)Landroid/os/Handler;

    move-result-object v0

    iget-object v1, p0, Lcom/niclaw/cote/MainActivity$Tab;->quiet:Ljava/lang/Runnable;

    invoke-virtual {v0, v1}, Landroid/os/Handler;->removeCallbacks(Ljava/lang/Runnable;)V

    .line 100
    :cond_3
    new-instance v0, Lcom/niclaw/cote/MainActivity$Tab$$ExternalSyntheticLambda3;

    invoke-direct {v0, p0}, Lcom/niclaw/cote/MainActivity$Tab$$ExternalSyntheticLambda3;-><init>(Lcom/niclaw/cote/MainActivity$Tab;)V

    iput-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->quiet:Ljava/lang/Runnable;

    .line 101
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0}, Lcom/niclaw/cote/MainActivity;->access$200(Lcom/niclaw/cote/MainActivity;)Landroid/os/Handler;

    move-result-object v0

    iget-object v1, p0, Lcom/niclaw/cote/MainActivity$Tab;->quiet:Ljava/lang/Runnable;

    const-wide/16 v2, 0x4b0

    invoke-virtual {v0, v1, v2, v3}, Landroid/os/Handler;->postDelayed(Ljava/lang/Runnable;J)Z

    return-void
.end method
