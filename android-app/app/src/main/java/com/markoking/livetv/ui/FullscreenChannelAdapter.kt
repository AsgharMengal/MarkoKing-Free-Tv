package com.markoking.livetv.ui

import android.content.res.ColorStateList
import android.view.LayoutInflater
import android.view.ViewGroup
import androidx.core.content.ContextCompat
import androidx.recyclerview.widget.RecyclerView
import coil.load
import com.markoking.livetv.R
import com.markoking.livetv.databinding.ItemFullscreenChannelBinding
import com.markoking.livetv.model.ChannelStatus
import com.markoking.livetv.model.RawChannel

class FullscreenChannelAdapter(
    private val onSelect: (RawChannel) -> Unit
) : RecyclerView.Adapter<FullscreenChannelAdapter.Holder>() {

    private val items = mutableListOf<RawChannel>()
    private val statusMap = mutableMapOf<String, ChannelStatus>()
    var activeChannelKey: String? = null

    fun submit(list: List<RawChannel>, currentKey: String?) {
        items.clear()
        items.addAll(list)
        activeChannelKey = currentKey
        notifyDataSetChanged()
    }

    fun updateStatus(key: String, status: ChannelStatus) {
        if (statusMap[key] == status) return
        statusMap[key] = status
        val idx = items.indexOfFirst { it.uniqueKey() == key }
        if (idx >= 0) notifyItemChanged(idx)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Holder {
        val binding = ItemFullscreenChannelBinding.inflate(
            LayoutInflater.from(parent.context),
            parent,
            false
        )
        return Holder(binding)
    }

    override fun getItemCount(): Int = items.size

    override fun onBindViewHolder(holder: Holder, position: Int) {
        holder.bind(items[position])
    }

    inner class Holder(
        private val binding: ItemFullscreenChannelBinding
    ) : RecyclerView.ViewHolder(binding.root) {
        fun bind(channel: RawChannel) {
            val ctx = binding.root.context
            val isActive = channel.uniqueKey() == activeChannelKey
            val status = statusMap[channel.uniqueKey()] ?: ChannelStatus.CHECKING
            val dotColor = ContextCompat.getColor(
                ctx,
                when (status) {
                    ChannelStatus.ONLINE -> R.color.marko_green
                    ChannelStatus.OFFLINE -> R.color.marko_red
                    ChannelStatus.CHECKING -> R.color.marko_amber
                }
            )
            binding.viewFsStatusDot.backgroundTintList = ColorStateList.valueOf(dotColor)
            binding.tvName.text = channel.name
            binding.tvName.setTextColor(
                ContextCompat.getColor(
                    ctx,
                    if (isActive) R.color.marko_cyan else R.color.marko_white
                )
            )
            binding.ivLogo.load(channel.logo) {
                crossfade(true)
                placeholder(R.drawable.splash_logo)
                error(R.drawable.splash_logo)
            }
            binding.root.setOnClickListener { onSelect(channel) }
        }
    }
}
