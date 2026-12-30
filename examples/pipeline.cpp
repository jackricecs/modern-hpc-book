#include <array>
#include <cstdio>

using Code = std::array<int,6>;
constexpr Code pairs{1,-1,2,-2,3,-3}, early{1,2,-1,3,-2,-3};

int dest(int op) { return op < 0 ? 4 : op; }

bool needs(int reader, int writer) {
    return reader < 0 && (dest(writer) == -reader || dest(writer) == 4);
}

int run(const Code& code, bool bypass, bool shared) {
    int f = 0, d = 0, x = 0, m = 0, w = 0;
    int pc = 0, ticks = 0, holds = 0, blocked = 0, retired = 0;
    while (retired < 6) {
        ++ticks;
        if (!f && pc < 6) {
            if (shared && m > 0) ++blocked;
            else f = code[pc++];
        }
        if (w) ++retired;
        const bool hold = bypass ? (x > 0 && needs(d,x))
                                 : (needs(d,x) || needs(d,m));
        w = m;
        m = x;
        x = hold ? 0 : d;
        if (hold) ++holds;
        else { d = f; f = 0; }
    }
    std::printf("%s bypass=%d shared=%d  holds=%d denied=%d cycles=%d\n",
                code == pairs ? "pairs" : "early", bypass, shared, holds, blocked, ticks);
    return ticks;
}

int score(const Code& code) {
    constexpr int product[] = {0,120,7,1};
    int reg[5]{};
    for (int op : code) {
        if (op > 0) reg[op] = product[op];
        else reg[4] += reg[-op];
    }
    return reg[4];
}

int main() {
    if (score(pairs) != 128 || score(early) != 128) return 1;
    if (run(pairs,false,false) != 16) return 1;
    if (run(pairs,true,false) != 13) return 1;
    if (run(early,true,false) != 10) return 1;
    if (run(early,true,true) != 12) return 1;
    std::puts("PASS both scores=128");
}
