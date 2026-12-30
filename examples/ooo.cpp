#include <array>
#include <cstdio>
#include <deque>
#include <initializer_list>
#include <string_view>

struct Inst { char op; int dst, a, b; };
constexpr Inst prog[] = {
    {'M',6,0,1}, {'A',7,7,6}, {'M',6,2,3},
    {'A',7,7,6}, {'M',6,4,5}, {'A',7,7,6},
    {'B',-1,7,8}, {'A',7,8,9}, {'A',10,7,9}
};

struct Row { int pc, a, b, d, x, w, c, flush; };
struct Config {
    int water, width, capacity, latency;
    bool ordered, piped, taken;
};

bool run(Config cfg, bool trace) {
    std::array<int,11> reg{10,12,7,1,1,1,0,0,cfg.water,0,-1}, ref = reg;
    std::array<int,11> map{}, checkpoint{};
    int value[22]{};
    for (int r = 0; r < 11; ++r) { map[r] = r; value[r] = reg[r]; }
    Row log[11]{};
    std::deque<int> rob;
    int pc = 0, expected = 0, count = 0, t = 0, nextM = 0;
    const auto ready = [&](int tag) { return tag < 11 || log[tag-11].w != 0; };
    while (pc < 9 || !rob.empty()) {
        ++t;
        for (int k = 0; k < cfg.width && !rob.empty(); ++k) {
            const int i = rob.front();
            Row& r = log[i];
            if (!r.w) break;
            if (r.pc != expected) return false;
            const auto [op,d,a,b] = prog[r.pc];
            if (op == 'B') expected = ref[a] > ref[b] ? 8 : 7;
            else {
                reg[d] = value[11+i];
                ref[d] = op == 'M' ? ref[a]*ref[b] : ref[a]+ref[b];
                ++expected;
            }
            if (reg != ref) return false;
            r.c = t;
            rob.pop_front();
        }
        bool redirect = false;
        for (int i : rob) {
            Row& r = log[i];
            const char op = prog[r.pc].op;
            if (!r.x || r.x + (op == 'M' ? cfg.latency : 1) != t) continue;
            r.w = t;
            const int a = value[r.a], b = value[r.b];
            value[11+i] = op == 'M' ? a*b : op == 'A' ? a+b : int(a>b);
            if (op == 'B' && (a>b) != cfg.taken) {
                pc = a>b ? 8 : 7;
                map = checkpoint;
                redirect = true;
                break;
            }
        }
        if (redirect) {
            while (prog[log[rob.back()].pc].op != 'B') {
                log[rob.back()].flush = t;
                rob.pop_back();
            }
        }
        bool busyA = false;
        int issued = 0;
        for (int i : rob) {
            Row& r = log[i];
            if (r.x) continue;
            const bool mul = prog[r.pc].op == 'M';
            if (!ready(r.a) || !ready(r.b) || (mul ? t < nextM : busyA)) {
                if (cfg.ordered) break;
                continue;
            }
            r.x = t;
            if (mul) nextM = t + (cfg.piped ? 1 : cfg.latency);
            else busyA = true;
            if (++issued == cfg.width) break;
        }
        for (int k = 0; !redirect && k < cfg.width && pc < 9; ++k) {
            if (int(rob.size()) == cfg.capacity) break;
            const auto [op,d,a,b] = prog[pc];
            log[count] = {pc,map[a],map[b],t,0,0,0,0};
            if (op == 'B') checkpoint = map;
            else map[d] = 11 + count;
            rob.push_back(count++);
            pc = op == 'B' && cfg.taken ? 8 : pc + 1;
        }
    }
    if (trace) {
        std::puts("id pc  D  X  W  C  F");
        for (int i = 0; i < count; ++i) {
            const auto r = log[i];
            std::printf("%2d %2d %2d %2d %2d %2d %2d\n",
                        i+1,r.pc+1,r.d,r.x,r.w,r.c,r.flush);
        }
        std::printf("cycles=%d score=%d\n",t,reg[10]);
    }
    return expected == 9 && reg[10] == (128 > cfg.water ? 128 : cfg.water);
}

int main(int argc, char** argv) {
    const bool all = argc == 2 && std::string_view(argv[1]) == "--all";
    if (argc != 1 && !all) {
        std::fputs("usage: ooo [--all]\n", stderr);
        return 2;
    }
    if (!all && !run({100,2,9,5,false,true,false},true)) return 1;
    for (int water : {100,128,150})
        for (int width : {1,2})
            for (int cap : {2,4,6,9})
                for (int latency : {1,3,5})
                    for (int mode = 0; mode < 8; ++mode) {
                        if (all) std::printf("config %d %d %d %d %d\n",
                                             water,width,cap,latency,mode);
                        if (!run({water,width,cap,latency,bool(mode&1),
                                  bool(mode&2),bool(mode&4)},all)) return 1;
                    }
    std::puts("PASS 576 configurations");
}
