.class final Lcom/niclaw/cote/MainActivity$VintedBridge;
.super Ljava/lang/Object;
.source "MainActivity.java"


# annotations
.annotation system Ldalvik/annotation/EnclosingClass;
    value = Lcom/niclaw/cote/MainActivity;
.end annotation

.annotation system Ldalvik/annotation/InnerClass;
    accessFlags = 0x12
    name = "VintedBridge"
.end annotation


# instance fields
.field final synthetic this$0:Lcom/niclaw/cote/MainActivity;


# direct methods
.method private constructor <init>(Lcom/niclaw/cote/MainActivity;)V
    .locals 0

    .line 126
    iput-object p1, p0, Lcom/niclaw/cote/MainActivity$VintedBridge;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    return-void
.end method

.method synthetic constructor <init>(Lcom/niclaw/cote/MainActivity;Lcom/niclaw/cote/MainActivity$1;)V
    .locals 0

    .line 126
    invoke-direct {p0, p1}, Lcom/niclaw/cote/MainActivity$VintedBridge;-><init>(Lcom/niclaw/cote/MainActivity;)V

    return-void
.end method


# virtual methods
.method public done(Ljava/lang/String;ILjava/lang/String;)V
    .locals 2
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    .line 128
    new-instance v0, Lorg/json/JSONObject;

    invoke-direct {v0}, Lorg/json/JSONObject;-><init>()V

    .line 129
    :try_start_0
    const-string v1, "status"

    invoke-virtual {v0, v1, p2}, Lorg/json/JSONObject;->put(Ljava/lang/String;I)Lorg/json/JSONObject;

    const-string p2, "body"

    invoke-virtual {v0, p2, p3}, Lorg/json/JSONObject;->put(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;
    :try_end_0
    .catch Ljava/lang/Exception; {:try_start_0 .. :try_end_0} :catch_0

    .line 130
    :catch_0
    iget-object p2, p0, Lcom/niclaw/cote/MainActivity$VintedBridge;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {p2}, Lcom/niclaw/cote/MainActivity;->access$200(Lcom/niclaw/cote/MainActivity;)Landroid/os/Handler;

    move-result-object p2

    new-instance p3, Lcom/niclaw/cote/MainActivity$VintedBridge$$ExternalSyntheticLambda0;

    invoke-direct {p3, p0, p1, v0}, Lcom/niclaw/cote/MainActivity$VintedBridge$$ExternalSyntheticLambda0;-><init>(Lcom/niclaw/cote/MainActivity$VintedBridge;Ljava/lang/String;Lorg/json/JSONObject;)V

    invoke-virtual {p2, p3}, Landroid/os/Handler;->post(Ljava/lang/Runnable;)Z

    return-void
.end method

.method synthetic lambda$done$0$com-niclaw-cote-MainActivity$VintedBridge(Ljava/lang/String;Lorg/json/JSONObject;)V
    .locals 1

    .line 130
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$VintedBridge;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0, p1, p2}, Lcom/niclaw/cote/MainActivity;->access$300(Lcom/niclaw/cote/MainActivity;Ljava/lang/String;Lorg/json/JSONObject;)V

    return-void
.end method
