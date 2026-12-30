#include <algorithm>
#include <cstdio>

extern "C" int best(int tea, int water) {
    return tea > water ? tea : water;
}

int update(int c, bool taken) {
    return std::clamp(c + (taken ? 1 : -1), 0, 3);
}

int misses(const char* stream, bool share) {
    int table[4] = {1,1,1,1};
    unsigned history = 0;
    int wrong = 0;
    for (int i = 0; stream[i]; ++i) {
        const bool taken = stream[i] == 'T';
        const unsigned pc = 0x100;
        const unsigned slot = ((pc >> 2) ^ (share ? history : 0u)) & 3u;
        int& c = table[slot];
        wrong += (c >= 2) != taken;
        c = update(c, taken);
        history = ((history << 1) | unsigned(taken)) & 3u;
    }
    return wrong;
}

int main() {
    for (int c = 0; c < 4; ++c) {
        if (update(c,true) != (c == 3 ? 3 : c+1)) return 1;
        if (update(c,false) != (c == 0 ? 0 : c-1)) return 1;
    }
    for (int a = -128; a <= 127; ++a)
        for (int b = -128; b <= 127; ++b)
            if (best(a,b) != std::max(a,b)) return 1;
    const char* traces[] = {"TTTNTTTN","TNTNTNTN","TTNNTTNN","NNNNNNNN"};
    for (const char* s : traces)
        std::printf("%s  PC=%d  gshare=%d\n",s,misses(s,false),misses(s,true));
    if (misses(traces[1],false) != 8 || misses(traces[1],true) != 2) return 1;
    std::printf("PASS best(128,100)=%d\n",best(128,100));
}
