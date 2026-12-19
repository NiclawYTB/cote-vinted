.class final Lcom/niclaw/cote/MainActivity$Bridge;
.super Ljava/lang/Object;
.source "MainActivity.java"


# annotations
.annotation system Ldalvik/annotation/EnclosingClass;
    value = Lcom/niclaw/cote/MainActivity;
.end annotation

.annotation system Ldalvik/annotation/InnerClass;
    accessFlags = 0x12
    name = "Bridge"
.end annotation


# instance fields
.field final synthetic this$0:Lcom/niclaw/cote/MainActivity;


# direct methods
.method private constructor <init>(Lcom/niclaw/cote/MainActivity;)V
    .locals 0

    .line 135
    iput-object p1, p0, Lcom/niclaw/cote/MainActivity$Bridge;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    return-void
.end method

.method synthetic constructor <init>(Lcom/niclaw/cote/MainActivity;Lcom/niclaw/cote/MainActivity$1;)V
    .locals 0

    .line 135
    invoke-direct {p0, p1}, Lcom/niclaw/cote/MainActivity$Bridge;-><init>(Lcom/niclaw/cote/MainActivity;)V

    return-void
.end method

.method static synthetic lambda$vinted$1(Lcom/niclaw/cote/MainActivity$Tab;Ljava/lang/String;Ljava/lang/String;)V
    .locals 2

    .line 143
    iget-object p0, p0, Lcom/niclaw/cote/MainActivity$Tab;->web:Landroid/webkit/WebView;

    new-instance v0, Ljava/lang/StringBuilder;

    const-string v1, "(async()=>{try{const a=(document.cookie.match(/(?:^|;\\s*)anon_id=([^;]+)/)||[])[1];const h={Accept:\'application/json\',platform:\'web\',\'x-next-app\':\'marketplace-web\',locale:\'fr-FR\'};if(a)h[\'x-anon-id\']=decodeURIComponent(a);const r=await fetch("

    invoke-direct {v0, v1}, Ljava/lang/StringBuilder;-><init>(Ljava/lang/String;)V

    .line 146
    invoke-static {p1}, Lorg/json/JSONObject;->quote(Ljava/lang/String;)Ljava/lang/String;

    move-result-object p1

    invoke-virtual {v0, p1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    move-result-object p1

    const-string v0, ",{credentials:\'include\',headers:h});VNative.done("

    invoke-virtual {p1, v0}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    move-result-object p1

    .line 147
    invoke-static {p2}, Lorg/json/JSONObject;->quote(Ljava/lang/String;)Ljava/lang/String;

    move-result-object v0

    invoke-virtual {p1, v0}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    move-result-object p1

    const-string v0, ",r.status,await r.text());}catch(e){VNative.done("

    invoke-virtual {p1, v0}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    move-result-object p1

    invoke-static {p2}, Lorg/json/JSONObject;->quote(Ljava/lang/String;)Ljava/lang/String;

    move-result-object p2

    invoke-virtual {p1, p2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    move-result-object p1

    const-string p2, ",0,String(e));}})()"

    invoke-virtual {p1, p2}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    move-result-object p1

    invoke-virtual {p1}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;

    move-result-object p1

    const/4 p2, 0x0

    .line 143
    invoke-virtual {p0, p1, p2}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V

    return-void
.end method


# virtual methods
.method public batteryOk()Z
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Bridge;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0}, Lcom/niclaw/cote/RadarService;->batteryOk(Landroid/content/Context;)Z

    move-result v0

    return v0
.end method

.method public deal(Ljava/lang/String;Ljava/lang/String;)V
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Bridge;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0, p1, p2}, Lcom/niclaw/cote/RadarService;->deal(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;)V

    return-void
.end method

.method synthetic lambda$page$0$com-niclaw-cote-MainActivity$Bridge(Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;)V
    .locals 1

    .line 137
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Bridge;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0, p1}, Lcom/niclaw/cote/MainActivity;->access$500(Lcom/niclaw/cote/MainActivity;Ljava/lang/String;)Lcom/niclaw/cote/MainActivity$Tab;

    move-result-object p1

    invoke-virtual {p1, p2, p3}, Lcom/niclaw/cote/MainActivity$Tab;->load(Ljava/lang/String;Ljava/lang/String;)V

    return-void
.end method

.method synthetic lambda$show$3$com-niclaw-cote-MainActivity$Bridge(Ljava/lang/String;)V
    .locals 1

    .line 157
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Bridge;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0, p1}, Lcom/niclaw/cote/MainActivity;->access$400(Lcom/niclaw/cote/MainActivity;Ljava/lang/String;)V

    return-void
.end method

.method synthetic lambda$vinted$2$com-niclaw-cote-MainActivity$Bridge(Ljava/lang/String;Ljava/lang/String;)V
    .locals 2

    .line 142
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Bridge;->this$0:Lcom/niclaw/cote/MainActivity;

    const-string v1, "vinted"

    invoke-static {v0, v1}, Lcom/niclaw/cote/MainActivity;->access$500(Lcom/niclaw/cote/MainActivity;Ljava/lang/String;)Lcom/niclaw/cote/MainActivity$Tab;

    move-result-object v0

    .line 143
    new-instance v1, Lcom/niclaw/cote/MainActivity$Bridge$$ExternalSyntheticLambda0;

    invoke-direct {v1, v0, p1, p2}, Lcom/niclaw/cote/MainActivity$Bridge$$ExternalSyntheticLambda0;-><init>(Lcom/niclaw/cote/MainActivity$Tab;Ljava/lang/String;Ljava/lang/String;)V

    .line 148
    iget-boolean p1, v0, Lcom/niclaw/cote/MainActivity$Tab;->ready:Z

    if-eqz p1, :cond_0

    invoke-interface {v1}, Ljava/lang/Runnable;->run()V

    return-void

    .line 150
    :cond_0
    iget-object p1, v0, Lcom/niclaw/cote/MainActivity$Tab;->queue:Ljava/util/List;

    invoke-interface {p1, v1}, Ljava/util/List;->add(Ljava/lang/Object;)Z

    .line 151
    iget-object p1, v0, Lcom/niclaw/cote/MainActivity$Tab;->web:Landroid/webkit/WebView;

    invoke-virtual {p1}, Landroid/webkit/WebView;->getUrl()Ljava/lang/String;

    move-result-object p1

    if-nez p1, :cond_1

    iget-object p1, v0, Lcom/niclaw/cote/MainActivity$Tab;->web:Landroid/webkit/WebView;

    const-string p2, "https://www.vinted.fr/"

    invoke-virtual {p1, p2}, Landroid/webkit/WebView;->loadUrl(Ljava/lang/String;)V

    :cond_1
    return-void
.end method

.method public notifOk()Z
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Bridge;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0}, Lcom/niclaw/cote/RadarService;->allowed(Landroid/content/Context;)Z

    move-result v0

    return v0
.end method

.method public page(Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;)V
    .locals 2
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    .line 137
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Bridge;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0}, Lcom/niclaw/cote/MainActivity;->access$200(Lcom/niclaw/cote/MainActivity;)Landroid/os/Handler;

    move-result-object v0

    new-instance v1, Lcom/niclaw/cote/MainActivity$Bridge$$ExternalSyntheticLambda1;

    invoke-direct {v1, p0, p2, p1, p3}, Lcom/niclaw/cote/MainActivity$Bridge$$ExternalSyntheticLambda1;-><init>(Lcom/niclaw/cote/MainActivity$Bridge;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;)V

    invoke-virtual {v0, v1}, Landroid/os/Handler;->post(Ljava/lang/Runnable;)Z

    return-void
.end method

.method public radar(I)V
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Bridge;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0, p1}, Lcom/niclaw/cote/RadarService;->run(Landroid/app/Activity;I)V

    return-void
.end method

.method public show(Ljava/lang/String;)V
    .locals 2
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    .line 157
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Bridge;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0}, Lcom/niclaw/cote/MainActivity;->access$200(Lcom/niclaw/cote/MainActivity;)Landroid/os/Handler;

    move-result-object v0

    new-instance v1, Lcom/niclaw/cote/MainActivity$Bridge$$ExternalSyntheticLambda3;

    invoke-direct {v1, p0, p1}, Lcom/niclaw/cote/MainActivity$Bridge$$ExternalSyntheticLambda3;-><init>(Lcom/niclaw/cote/MainActivity$Bridge;Ljava/lang/String;)V

    invoke-virtual {v0, v1}, Landroid/os/Handler;->post(Ljava/lang/Runnable;)Z

    return-void
.end method

.method public vinted(Ljava/lang/String;Ljava/lang/String;)V
    .locals 2
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    .line 141
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Bridge;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0}, Lcom/niclaw/cote/MainActivity;->access$200(Lcom/niclaw/cote/MainActivity;)Landroid/os/Handler;

    move-result-object v0

    new-instance v1, Lcom/niclaw/cote/MainActivity$Bridge$$ExternalSyntheticLambda2;

    invoke-direct {v1, p0, p2, p1}, Lcom/niclaw/cote/MainActivity$Bridge$$ExternalSyntheticLambda2;-><init>(Lcom/niclaw/cote/MainActivity$Bridge;Ljava/lang/String;Ljava/lang/String;)V

    invoke-virtual {v0, v1}, Landroid/os/Handler;->post(Ljava/lang/Runnable;)Z

    return-void
.end method
