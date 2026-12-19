.class public final synthetic Lcom/niclaw/cote/MainActivity$Tab$$ExternalSyntheticLambda3;
.super Ljava/lang/Object;
.source "D8$$SyntheticClass"

# interfaces
.implements Ljava/lang/Runnable;


# instance fields
.field public final synthetic f$0:Lcom/niclaw/cote/MainActivity$Tab;


# direct methods
.method public synthetic constructor <init>(Lcom/niclaw/cote/MainActivity$Tab;)V
    .locals 0

    .line 0
    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    iput-object p1, p0, Lcom/niclaw/cote/MainActivity$Tab$$ExternalSyntheticLambda3;->f$0:Lcom/niclaw/cote/MainActivity$Tab;

    return-void
.end method


# virtual methods
.method public final run()V
    .locals 1

    .line 0
    iget-object v0, p0, Lcom/niclaw/cote/MainActivity$Tab$$ExternalSyntheticLambda3;->f$0:Lcom/niclaw/cote/MainActivity$Tab;

    invoke-virtual {v0}, Lcom/niclaw/cote/MainActivity$Tab;->extract()V

    return-void
.end method
