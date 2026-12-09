/* STEP 2 of the endgame analysis: solve every King + Bishop + Knight vs King position.

   Same idea as krk_solver.py (work backward from every checkmate), but this ending has
   about 16.7 million positions for each side to move, so it is written in C for speed.
   The attacking side's pieces are "a" (king), "b" (bishop), "n" (knight); the lone king is "d".
   The rules are the same for either color, so the table works with Black attacking.

   Each position is stored at index ((ak*64 + b)*64 + n)*64 + dk.
   TA = attacker to move, TD = defender to move.
   A value of -1 means illegal or not a forced mate; otherwise it is plies (half-moves) to mate.
   The longest forced mate it finds is 65 plies, mate in 33.

   Build and run:  gcc -O2 -o kbnk_solver kbnk_solver.c && ./kbnk_solver   (a few minutes)
   Output:         kbnk_A.bin and kbnk_D.bin (16 MB each, not stored on GitHub: run this to recreate them) */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define N64 64
#define IDX(a,b,n,d) ((((a)*64+(b))*64+(n))*64+(d))
static signed char *TA, *TD;
static int F(int s){return s&7;} static int R(int s){return s>>3;}
static int adj(int a,int b){return a!=b && abs(F(a)-F(b))<=1 && abs(R(a)-R(b))<=1;}
static int KN[64][9], NN[64][9];
static int knight_hit(int n,int s){int df=abs(F(n)-F(s)),dr=abs(R(n)-R(s));return (df==1&&dr==2)||(df==2&&dr==1);}
/* bishop on b attacks s, given occupied squares occ1, occ2 as blockers (s itself ignored) */
static int bishop_hit(int b,int s,int o1,int o2){
  int df=F(s)-F(b), dr=R(s)-R(b);
  if(df==0||abs(df)!=abs(dr)) return 0;
  int sf=df>0?1:-1, sr=dr>0?1:-1, x=b;
  for(;;){ x+=sf+8*sr; if(x==s) return 1; if(x==o1||x==o2) return 0; }
}
static int dirs[4][2]={{1,1},{1,-1},{-1,1},{-1,-1}};
static int legalpos(int a,int b,int n,int d){
  return a!=b&&a!=n&&a!=d&&b!=n&&b!=d&&n!=d&&!adj(a,d);
}
static int in_check(int a,int b,int n,int d){ return bishop_hit(b,d,a,n)||knight_hit(n,d); }
int main(){
  size_t SZ=(size_t)1<<24;
  TA=malloc(SZ); TD=malloc(SZ); memset(TA,-1,SZ); memset(TD,-1,SZ);
  for(int s=0;s<64;s++){int k=0,m=0; for(int t=0;t<64;t++){ if(adj(s,t)) KN[s][k++]=t; if(knight_hit(s,t)) NN[s][m++]=t;} KN[s][k]=-1; NN[s][m]=-1;}
  /* mates: defender to move, in check, no legal moves */
  long mates=0;
  for(int a=0;a<64;a++)for(int b=0;b<64;b++)for(int n=0;n<64;n++)for(int d=0;d<64;d++){
    if(!legalpos(a,b,n,d)||!in_check(a,b,n,d)) continue;
    int any=0;
    for(int i=0;KN[d][i]>=0&&!any;i++){int t=KN[d][i];
      if(t==a||adj(t,a)) continue;
      if(t==b){ if(!knight_hit(n,b)) any=1; continue; }      /* capture bishop if undefended */
      if(t==n){ if(!bishop_hit(b,n,a,-1)) any=1; continue; }  /* capture knight if undefended */
      if(bishop_hit(b,t,a,n)||knight_hit(n,t)) continue;
      any=1; }
    if(!any){ TD[IDX(a,b,n,d)]=0; mates++; }
  }
  fprintf(stderr,"mates %ld\n",mates);
  for(int ply=1;ply<200;ply++){
    long found=0;
    if(ply&1){ /* attacker to move: mate-in-ply if some move reaches D with value ply-1 */
      for(int a=0;a<64;a++)for(int b=0;b<64;b++)for(int n=0;n<64;n++)for(int d=0;d<64;d++){
        size_t ix=IDX(a,b,n,d); if(TA[ix]>=0) continue;
        if(!legalpos(a,b,n,d)||in_check(a,b,n,d)) continue;
        int hit=0;
        for(int i=0;KN[a][i]>=0&&!hit;i++){int t=KN[a][i]; if(t==b||t==n||adj(t,d)) continue; if(TD[IDX(t,b,n,d)]==ply-1) hit=1;}
        for(int i=0;NN[n][i]>=0&&!hit;i++){int t=NN[n][i]; if(t==a||t==b||t==d) continue; if(TD[IDX(a,b,t,d)]==ply-1) hit=1;}
        for(int k=0;k<4&&!hit;k++){int f=F(b),r=R(b); for(;;){f+=dirs[k][0];r+=dirs[k][1]; if(f<0||f>7||r<0||r>7) break; int t=r*8+f; if(t==a||t==n||t==d) break; if(TD[IDX(a,t,n,d)]==ply-1){hit=1;break;}}}
        if(hit){TA[ix]=ply;found++;}
      }
    } else { /* defender to move: lost-in-ply if every move reaches A with known value and the max is ply-1 */
      for(int a=0;a<64;a++)for(int b=0;b<64;b++)for(int n=0;n<64;n++)for(int d=0;d<64;d++){
        size_t ix=IDX(a,b,n,d); if(TD[ix]>=0) continue;
        if(!legalpos(a,b,n,d)) continue;
        int ok=1,mx=-1,cnt=0;
        for(int i=0;KN[d][i]>=0&&ok;i++){int t=KN[d][i];
          if(t==a||adj(t,a)) continue;
          if(t==b){ if(!knight_hit(n,b)) ok=0; continue; }
          if(t==n){ if(!bishop_hit(b,n,a,-1)) ok=0; continue; }
          if(bishop_hit(b,t,a,n)||knight_hit(n,t)) continue;
          cnt++; signed char v=TA[IDX(a,b,n,t)]; if(v<0) ok=0; else if(v>mx) mx=v; }
        if(ok&&cnt>0&&mx==ply-1){TD[ix]=ply;found++;}
      }
    }
    fprintf(stderr,"ply %d found %ld\n",ply,found);
    if(!found && !(ply&1)) { /* check two quiet plies in a row */ static int q=0; if(++q>=2) break; } 
  }
  FILE*fa=fopen("kbnk_A.bin","wb"); fwrite(TA,1,SZ,fa); fclose(fa);
  FILE*fd=fopen("kbnk_D.bin","wb"); fwrite(TD,1,SZ,fd); fclose(fd);
  return 0;
}
