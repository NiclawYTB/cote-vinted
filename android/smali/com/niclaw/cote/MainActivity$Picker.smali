.class final Lcom/niclaw/cote/MainActivity$Picker;
.super Landroid/webkit/WebChromeClient;
.source "MainActivity.java"


# instance fields
.field final a:Lcom/niclaw/cote/MainActivity;


# direct methods
.method constructor <init>(Lcom/niclaw/cote/MainActivity;)V
    .locals 0

    invoke-direct {p0}, Landroid/webkit/WebChromeClient;-><init>()V

    iput-object p1, p0, Lcom/niclaw/cote/MainActivity$Picker;->a:Lcom/niclaw/cote/MainActivity;

    return-void
.end method


# virtual methods
.method public onShowFileChooser(Landroid/webkit/WebView;Landroid/webkit/ValueCallback;Landroid/webkit/WebChromeClient$FileChooserParams;)Z
    .locals 4

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Picker;->a:Lcom/niclaw/cote/MainActivity;

    iget-object v1, v0, Lcom/niclaw/cote/MainActivity;->photoCb:Landroid/webkit/ValueCallback;

    if-eqz v1, :cond_0

    const/4 v2, 0x0

    invoke-interface {v1, v2}, Landroid/webkit/ValueCallback;->onReceiveValue(Ljava/lang/Object;)V

    :cond_0
    iput-object p2, v0, Lcom/niclaw/cote/MainActivity;->photoCb:Landroid/webkit/ValueCallback;

    new-instance v1, Landroid/content/Intent;

    const-string v2, "android.intent.action.GET_CONTENT"

    invoke-direct {v1, v2}, Landroid/content/Intent;-><init>(Ljava/lang/String;)V

    const-string v2, "android.intent.category.OPENABLE"

    invoke-virtual {v1, v2}, Landroid/content/Intent;->addCategory(Ljava/lang/String;)Landroid/content/Intent;

    const-string v2, "image/*"

    invoke-virtual {v1, v2}, Landroid/content/Intent;->setType(Ljava/lang/String;)Landroid/content/Intent;

    const-string v2, "android.intent.extra.ALLOW_MULTIPLE"

    const/4 v3, 0x1

    invoke-virtual {v1, v2, v3}, Landroid/content/Intent;->putExtra(Ljava/lang/String;Z)Landroid/content/Intent;

    const-string v2, "Photo du lot"

    invoke-static {v1, v2}, Landroid/content/Intent;->createChooser(Landroid/content/Intent;Ljava/lang/CharSequence;)Landroid/content/Intent;

    move-result-object v1

    :try_start_0
    const/16 v2, 0x1092

    invoke-virtual {v0, v1, v2}, Lcom/niclaw/cote/MainActivity;->startActivityForResult(Landroid/content/Intent;I)V
    :try_end_0
    .catch Ljava/lang/Exception; {:try_start_0 .. :try_end_0} :catch_0

    const/4 v1, 0x1

    return v1

    :catch_0
    move-exception v1

    const/4 v1, 0x0

    iput-object v1, v0, Lcom/niclaw/cote/MainActivity;->photoCb:Landroid/webkit/ValueCallback;

    const/4 v1, 0x0

    return v1
.end method
