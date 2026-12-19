.class Lcom/niclaw/cote/MainActivity$Tab$1;
.super Landroid/webkit/WebViewClient;
.source "MainActivity.java"


# annotations
.annotation system Ldalvik/annotation/EnclosingMethod;
    value = Lcom/niclaw/cote/MainActivity$Tab;-><init>(Lcom/niclaw/cote/MainActivity;Ljava/lang/String;)V
.end annotation

.annotation system Ldalvik/annotation/InnerClass;
    accessFlags = 0x0
    name = null
.end annotation


# static fields
.field static final JUNK:[Ljava/lang/String;


# instance fields
.field final synthetic this$1:Lcom/niclaw/cote/MainActivity$Tab;

.field final synthetic val$this$0:Lcom/niclaw/cote/MainActivity;


# direct methods
.method static constructor <clinit>()V
    .locals 2

    const-string v0, ".doubleclick.net,.googlesyndication.com,.googleadservices.com,.googletagservices.com,.adservice.google.com,.adservice.google.fr,.fundingchoicesmessages.google.com,.imasdk.googleapis.com,.2mdn.net,.amazon-adsystem.com,.criteo.com,.criteo.net,.adnxs.com,.rubiconproject.com,.pubmatic.com,.openx.net,.casalemedia.com,.indexww.com,.smartadserver.com,.sascdn.com,.adsrvr.org,.3lift.com,.teads.tv,.taboola.com,.outbrain.com,.adform.net,.360yield.com,.seedtag.com,.richaudience.com,.smilewanted.com,.sharethrough.com,.media.net,.bidswitch.net,.pub.network,.vntsm.com,.id5-sync.com,.liadm.com,.rlcdn.com,.crwdcntrl.net,.moatads.com,.adsafeprotected.com,.doubleverify.com,.quantserve.com,.scorecardresearch.com,.google-analytics.com,.analytics.google.com,.facebook.net,.hotjar.com,.hotjar.io,.clarity.ms,.contentsquare.net,.bat.bing.com,.analytics.tiktok.com,.sc-static.net,.ct.pinterest.com,.js-agent.newrelic.com,.nr-data.net,.datadoghq-browser-agent.com,.browser-intake-datadoghq.eu,.browser-intake-datadoghq.com,.privacy-center.org,.cookielaw.org,.onetrust.com,.cookiebot.com,.consensu.org,.privacy-mgmt.com"

    const-string v1, ","

    invoke-virtual {v0, v1}, Ljava/lang/String;->split(Ljava/lang/String;)[Ljava/lang/String;

    move-result-object v0

    sput-object v0, Lcom/niclaw/cote/MainActivity$Tab$1;->JUNK:[Ljava/lang/String;

    return-void
.end method

.method constructor <init>(Lcom/niclaw/cote/MainActivity$Tab;Lcom/niclaw/cote/MainActivity;)V
    .locals 0

    .line 70
    iput-object p1, p0, Lcom/niclaw/cote/MainActivity$Tab$1;->this$1:Lcom/niclaw/cote/MainActivity$Tab;

    iput-object p2, p0, Lcom/niclaw/cote/MainActivity$Tab$1;->val$this$0:Lcom/niclaw/cote/MainActivity;

    invoke-direct {p0}, Landroid/webkit/WebViewClient;-><init>()V

    return-void
.end method

.method static junk(Ljava/lang/String;)Z
    .locals 5

    const/4 v0, 0x0

    if-nez p0, :cond_0

    return v0

    :cond_0
    const-string v1, "."

    invoke-virtual {v1, p0}, Ljava/lang/String;->concat(Ljava/lang/String;)Ljava/lang/String;

    move-result-object p0

    sget-object v1, Lcom/niclaw/cote/MainActivity$Tab$1;->JUNK:[Ljava/lang/String;

    array-length v2, v1

    :goto_0
    if-ge v0, v2, :cond_2

    aget-object v3, v1, v0

    invoke-virtual {v3}, Ljava/lang/String;->isEmpty()Z

    move-result v4

    if-nez v4, :cond_1

    invoke-virtual {p0, v3}, Ljava/lang/String;->endsWith(Ljava/lang/String;)Z

    move-result v3

    if-eqz v3, :cond_1

    const/4 v0, 0x1

    return v0

    :cond_1
    add-int/lit8 v0, v0, 0x1

    goto :goto_0

    :cond_2
    const/4 v0, 0x0

    return v0
.end method


# virtual methods
.method public onPageCommitVisible(Landroid/webkit/WebView;Ljava/lang/String;)V
    .locals 0

    .line 73
    iget-object p1, p0, Lcom/niclaw/cote/MainActivity$Tab$1;->this$1:Lcom/niclaw/cote/MainActivity$Tab;

    iget-object p1, p1, Lcom/niclaw/cote/MainActivity$Tab;->src:Ljava/lang/String;

    const-string p2, "vinted"

    invoke-virtual {p2, p1}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z

    move-result p1

    if-eqz p1, :cond_0

    iget-object p1, p0, Lcom/niclaw/cote/MainActivity$Tab$1;->this$1:Lcom/niclaw/cote/MainActivity$Tab;

    invoke-virtual {p1}, Lcom/niclaw/cote/MainActivity$Tab;->onLoaded()V

    :cond_0
    return-void
.end method

.method public onPageFinished(Landroid/webkit/WebView;Ljava/lang/String;)V
    .locals 0

    .line 71
    iget-object p1, p0, Lcom/niclaw/cote/MainActivity$Tab$1;->this$1:Lcom/niclaw/cote/MainActivity$Tab;

    invoke-virtual {p1}, Lcom/niclaw/cote/MainActivity$Tab;->onLoaded()V

    return-void
.end method

.method public shouldInterceptRequest(Landroid/webkit/WebView;Landroid/webkit/WebResourceRequest;)Landroid/webkit/WebResourceResponse;
    .locals 5

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab$1;->this$1:Lcom/niclaw/cote/MainActivity$Tab;

    iget-boolean v0, v0, Lcom/niclaw/cote/MainActivity$Tab;->vis:Z

    if-nez v0, :cond_0

    invoke-interface {p2}, Landroid/webkit/WebResourceRequest;->isForMainFrame()Z

    move-result v0

    if-nez v0, :cond_0

    invoke-interface {p2}, Landroid/webkit/WebResourceRequest;->getUrl()Landroid/net/Uri;

    move-result-object v0

    if-eqz v0, :cond_0

    invoke-virtual {v0}, Landroid/net/Uri;->getHost()Ljava/lang/String;

    move-result-object v0

    invoke-static {v0}, Lcom/niclaw/cote/MainActivity$Tab$1;->junk(Ljava/lang/String;)Z

    move-result v0

    if-eqz v0, :cond_0

    new-instance v0, Landroid/webkit/WebResourceResponse;

    const-string v1, "text/plain"

    const-string v2, "utf-8"

    new-instance v3, Ljava/io/ByteArrayInputStream;

    const/4 v4, 0x0

    new-array v4, v4, [B

    invoke-direct {v3, v4}, Ljava/io/ByteArrayInputStream;-><init>([B)V

    invoke-direct {v0, v1, v2, v3}, Landroid/webkit/WebResourceResponse;-><init>(Ljava/lang/String;Ljava/lang/String;Ljava/io/InputStream;)V

    return-object v0

    :cond_0
    const/4 v0, 0x0

    return-object v0
.end method
