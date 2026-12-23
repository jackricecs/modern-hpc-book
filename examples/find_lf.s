.intel_syntax noprefix
.text
.globl find_lf
find_lf:
    xor eax, eax
.Lnext:
    cmp rax, rdx
    jae .Ldone
    cmp byte ptr [rcx + rax], 10
    je .Ldone
    inc rax
    jmp .Lnext
.Ldone:
    ret
