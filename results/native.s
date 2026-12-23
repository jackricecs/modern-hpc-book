add_native:                             # @add_native
.Lfunc_begin1:
	.cv_func_id 1
# %bb.0:
	#DEBUG_VALUE: add_native:a <- $ecx
	#DEBUG_VALUE: add_native:b <- $edx
	.cv_loc	1 1 64 0                        # book/examples/adder.cpp:64:0
                                        # kill: def $edx killed $edx def $rdx
                                        # kill: def $ecx killed $ecx def $rcx
	lea	eax, [rcx + rdx]
	ret
