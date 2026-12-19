.class final Lcom/niclaw/cote/RadarService$Go;
.super Ljava/lang/Object;
.source "RadarService.java"

# interfaces
.implements Ljava/lang/Runnable;


# instance fields
.field final a:Landroid/app/Activity;

.field final what:I


# direct methods
.method constructor <init>(Landroid/app/Activity;I)V
    .locals 0

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    iput-object p1, p0, Lcom/niclaw/cote/RadarService$Go;->a:Landroid/app/Activity;

    iput p2, p0, Lcom/niclaw/cote/RadarService$Go;->what:I

    return-void
.end method


# virtual methods
.method public run()V
    .locals 2

    iget-object v0, p0, Lcom/niclaw/cote/RadarService$Go;->a:Landroid/app/Activity;

    iget v1, p0, Lcom/niclaw/cote/RadarService$Go;->what:I

    invoke-static {v0, v1}, Lcom/niclaw/cote/RadarService;->apply(Landroid/app/Activity;I)V

    return-void
.end method
