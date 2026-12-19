.class final Lcom/niclaw/cote/MainActivity$Tab$Poll;
.super Ljava/lang/Object;
.source "MainActivity.java"

# interfaces
.implements Ljava/lang/Runnable;
.implements Landroid/webkit/ValueCallback;


# instance fields
.field final gen:I

.field last:Ljava/lang/String;

.field final tab:Lcom/niclaw/cote/MainActivity$Tab;


# direct methods
.method constructor <init>(Lcom/niclaw/cote/MainActivity$Tab;I)V
    .locals 0

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    iput-object p1, p0, Lcom/niclaw/cote/MainActivity$Tab$Poll;->tab:Lcom/niclaw/cote/MainActivity$Tab;

    iput p2, p0, Lcom/niclaw/cote/MainActivity$Tab$Poll;->gen:I

    return-void
.end method

.method private live()Z
    .locals 3

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab$Poll;->tab:Lcom/niclaw/cote/MainActivity$Tab;

    iget-object v1, v0, Lcom/niclaw/cote/MainActivity$Tab;->pendingId:Ljava/lang/String;

    if-eqz v1, :cond_0

    iget v1, v0, Lcom/niclaw/cote/MainActivity$Tab;->gen:I

    iget v2, p0, Lcom/niclaw/cote/MainActivity$Tab$Poll;->gen:I

    if-ne v1, v2, :cond_0

    const/4 v0, 0x1

    return v0

    :cond_0
    const/4 v0, 0x0

    return v0
.end method


# virtual methods
.method public onReceiveValue(Ljava/lang/Object;)V
    .locals 4

    invoke-direct {p0}, Lcom/niclaw/cote/MainActivity$Tab$Poll;->live()Z

    move-result v0

    if-eqz v0, :cond_2

    instance-of v0, p1, Ljava/lang/String;

    if-eqz v0, :cond_1

    check-cast p1, Ljava/lang/String;

    invoke-virtual {p1}, Ljava/lang/String;->length()I

    move-result v0

    if-eqz v0, :cond_1

    const/4 v0, 0x0

    invoke-virtual {p1, v0}, Ljava/lang/String;->charAt(I)C

    move-result v0

    const/16 v1, 0x31

    if-lt v0, v1, :cond_1

    const/16 v1, 0x39

    if-gt v0, v1, :cond_1

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab$Poll;->last:Ljava/lang/String;

    invoke-virtual {p1, v0}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z

    move-result v0

    if-eqz v0, :cond_0

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab$Poll;->tab:Lcom/niclaw/cote/MainActivity$Tab;

    invoke-virtual {v0}, Lcom/niclaw/cote/MainActivity$Tab;->extract()V

    return-void

    :cond_0
    iput-object p1, p0, Lcom/niclaw/cote/MainActivity$Tab$Poll;->last:Ljava/lang/String;

    goto :goto_0

    :cond_1
    const/4 v0, 0x0

    iput-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab$Poll;->last:Ljava/lang/String;

    :goto_0
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab$Poll;->tab:Lcom/niclaw/cote/MainActivity$Tab;

    iget-object v0, v0, Lcom/niclaw/cote/MainActivity$Tab;->this$0:Lcom/niclaw/cote/MainActivity;

    invoke-static {v0}, Lcom/niclaw/cote/MainActivity;->access$200(Lcom/niclaw/cote/MainActivity;)Landroid/os/Handler;

    move-result-object v0

    const-wide/16 v1, 0x96

    invoke-virtual {v0, p0, v1, v2}, Landroid/os/Handler;->postDelayed(Ljava/lang/Runnable;J)Z

    :cond_2
    return-void
.end method

.method public run()V
    .locals 2

    invoke-direct {p0}, Lcom/niclaw/cote/MainActivity$Tab$Poll;->live()Z

    move-result v0

    if-eqz v0, :cond_0

    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab$Poll;->tab:Lcom/niclaw/cote/MainActivity$Tab;

    iget-object v0, v0, Lcom/niclaw/cote/MainActivity$Tab;->web:Landroid/webkit/WebView;

    const-string v1, "(function(){try{if(window.__coteOld)return 0;var d=document;if(d.readyState==\'loading\')return 0;var h=location.hostname,n=function(s){return d.querySelectorAll(s).length};if(h.indexOf(\'leboncoin.\')>=0)return performance.now()>1500&&d.getElementById(\'__NEXT_DATA__\')?1:0;if(h.indexOf(\'ebay.\')>=0)return n(\'[class*=s-card__price],[class*=s-item__price]\');if(h.indexOf(\'pricecharting.\')>=0)return n(\'#used_price,#complete_price,#new_price,td[class*=title]\');if(h.indexOf(\'micromania.\')>=0){var t=d.querySelectorAll(\'.product-tile,[data-pid]\'),k=0;for(var i=0;i<t.length;i++)if(t[i].textContent.indexOf(\'\u20ac\')>=0||t[i].querySelector(\'[content]\'))k++;return k}if(h.indexOf(\'vinted.\')>=0)return n(\"script[type=\'application/ld+json\']\");return 0}catch(e){return 0}})()"

    invoke-virtual {v0, v1, p0}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V

    :cond_0
    return-void
.end method
