.intel_syntax noprefix
.text
.globl swap_rb
swap_rb:
    mov al, byte ptr [rcx + rdx*4]
    mov r8b, byte ptr [rcx + rdx*4 + 2]
    mov byte ptr [rcx + rdx*4], r8b
    mov byte ptr [rcx + rdx*4 + 2], al
    ret

.globl sample16
sample16:
    movsx eax, word ptr [rcx + rdx*2]
    ret
